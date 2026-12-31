"""Non-clinical, transparent donor discovery. No blood compatibility inference."""
# Approximate district centre coordinates, not donor addresses.
DISTRICTS = {
    "Ampara": [7.29,81.67], "Anuradhapura": [8.31,80.40],
    "Badulla": [6.99,81.05], "Batticaloa": [7.73,81.69],
    "Colombo": [6.93,79.86], "Galle": [6.03,80.22],
    "Gampaha": [7.09,80.00], "Hambantota": [6.12,81.12],
    "Jaffna": [9.66,80.01], "Kalutara": [6.59,79.96],
    "Kandy": [7.29,80.64], "Kegalle": [7.25,80.35],
    "Kilinochchi": [9.38,80.40], "Kurunegala": [7.49,80.36],
    "Mannar": [8.98,79.91], "Matale": [7.47,80.62],
    "Matara": [5.95,80.55], "Monaragala": [6.87,81.35],
    "Mullaitivu": [9.27,80.81], "Nuwara Eliya": [6.95,80.78],
    "Polonnaruwa": [7.94,81.00], "Puttalam": [8.04,79.84],
    "Ratnapura": [6.68,80.40], "Trincomalee": [8.59,81.23],
    "Vavuniya": [8.75,80.50],
}
BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]

def rank_donors(donors, request):
    """Eligibility/compatibility are deliberately NOT determined by this code."""
    candidates = []
    for donor in donors:
        if not (donor.role == "donor" and donor.verified and donor.available
                and donor.blood_group == request.blood_group):
            continue
        reasons = ["Same recorded blood group", "Available and account verified"]
        score = 60
        if donor.district == request.district:
            score += 30
            reasons.append("Same district")
        if donor.screening_ready:
            score += 10
            reasons.append("Willing to attend staff screening")
        candidates.append((donor, score, reasons))
    return sorted(candidates, key=lambda x: (-x[1], x[0].id))
