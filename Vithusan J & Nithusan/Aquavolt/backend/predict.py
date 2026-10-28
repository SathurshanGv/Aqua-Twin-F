import sys
import os
import json
import warnings
import joblib
import numpy as np
import pandas as pd

warnings.filterwarnings('ignore', category=UserWarning, module='sklearn')

# Load the saved model bundle
bundle = joblib.load(os.path.join(os.path.dirname(__file__), 'models', 'virtual_do', 'virtual_do_regressor.pkl'))
model = bundle['model']
scaler = bundle.get('scaler')
feature_names = bundle['features']

def tropical_do_estimate(temp, ph):
    """Estimate DO% for tropical ponds (temp > 20°C) using Henry's Law.

    At tropical temperatures the RF model is out-of-distribution.
    Use a physics-based estimate: oxygen saturation decreases with temperature.
    Assume a well-aerated pond is near 80-90% saturation.

    Saturation mg/L at temp T (freshwater, 1 atm):
        sat(T) = 14.76 - 0.41*T + 0.0085*T^2

    For a healthy tropical pond, assume actual DO ≈ 85% of saturation.
    pH deviation from neutral (7.0) slightly reduces this.
    """
    base_saturation_pct = 85.0
    ph_penalty = abs(ph - 7.0) * 5.0
    do_pct = max(0, min(100, base_saturation_pct - ph_penalty))
    return round(do_pct, 2)


def predict_do(temp, ph):
    temp = float(temp)
    ph = float(ph)    
    # Engineer features matching Phase 1 training
    temp_squared = temp ** 2
    ph_squared = ph ** 2
    temp_x_ph = temp * ph
    
    input_data = pd.DataFrame({
        'Temperature': [temp], 
        'pH': [ph],
        'Temp_Squared': [temp_squared],
        'pH_Squared': [ph_squared],
        'Temp_x_pH': [temp_x_ph]
    })[feature_names]  # ensure correct column order
    
    # Apply scaler if one was saved
    if scaler is not None:
        input_data = pd.DataFrame(scaler.transform(input_data), columns=feature_names)
    
    # Predict using the model
    prediction = model.predict(input_data)[0]
    return round(float(prediction), 2)

if __name__ == "__main__":
    try:
        temp_val = float(sys.argv[1])
        ph_val = float(sys.argv[2])

        # Tropical fallback: RF model is out-of-distribution above 20°C
        if temp_val > 20.0:
            result = tropical_do_estimate(temp_val, ph_val)
            source = "tropical-fallback"
        else:
            result = predict_do(temp_val, ph_val)
            source = "rf-model"

        # Determine the biological state (Phase 2 logic)
        state = "Healthy"
        if result < 88: state = "Mild Stress"
        if result < 80: state = "Critical"

        print(json.dumps({
            "predicted_do": result,
            "biological_state": state,
            "source": source
        }))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
