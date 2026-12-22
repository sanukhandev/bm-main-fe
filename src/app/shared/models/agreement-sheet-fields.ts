export const AGREEMENT_SHEET_OPTIONS = [
  {
    "key": "electricity_water_payer",
    "label": "Electricity and water payer",
    "options": [
      {
        "value": "owner",
        "label": "Owner"
      },
      {
        "value": "tenant",
        "label": "Tenant"
      }
    ]
  },
  {
    "key": "sewage_payer",
    "label": "Sewage payer",
    "options": [
      {
        "value": "owner",
        "label": "Owner"
      },
      {
        "value": "tenant",
        "label": "Tenant"
      }
    ]
  },
  {
    "key": "air_conditioning",
    "label": "Air conditioning",
    "options": [
      {
        "value": "included",
        "label": "Included"
      },
      {
        "value": "excluded",
        "label": "Excluded"
      }
    ]
  },
  {
    "key": "furnishing_status",
    "label": "Furniture status",
    "options": [
      {
        "value": "furnished",
        "label": "Furnished"
      },
      {
        "value": "unfurnished",
        "label": "Unfurnished"
      }
    ]
  },
  {
    "key": "cheque_type",
    "label": "Cheque type",
    "options": [
      {
        "value": "dated",
        "label": "Dated"
      },
      {
        "value": "undated",
        "label": "Undated"
      }
    ]
  }
] as const;

export const AGREEMENT_SHEET_INPUTS = [
  {
    "key": "electricity_account_no",
    "label": "Electricity and water account number"
  },
  {
    "key": "premise_id",
    "label": "Premise ID"
  },
  {
    "key": "parking_no",
    "label": "Parking number"
  }
] as const;
