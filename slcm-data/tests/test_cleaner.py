from slcm_data.cleaner import clean_data

def test_cleaner():
    data = [
        {"name": " Meera ", "branch": " CSE "},
        {"name": "Meera", "branch": "CSE"},
        {"name": " Akash ", "branch": "Mechanical"}
    ]

    result = clean_data(data)

    assert len(result) == 2
    assert result[0]["name"] == "Meera"
    assert result[0]["branch"] == "CSE"