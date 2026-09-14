import sys
import json
import warnings
import joblib
import numpy as np
import pandas as pd

warnings.filterwarnings('ignore', category=UserWarning, module='sklearn')

# Load the saved model bundle
bundle = joblib.load('virtual_do_regressor.pkl')
model = bundle['model']
scaler = bundle.get('scaler')
feature_names = bundle['features']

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
        temp_val = sys.argv[1]
        ph_val = sys.argv[2]
        result = predict_do(temp_val, ph_val)
        
        # Determine the biological state (Phase 2 logic)
        state = "Healthy"
        if result < 88: state = "Mild Stress"
        if result < 80: state = "Critical"
        
        print(json.dumps({"predicted_do": result, "biological_state": state}))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
