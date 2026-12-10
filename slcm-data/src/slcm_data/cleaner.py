def clean_data(data):
    cleaned_data = []

    for row in data:
        cleaned_row = {}

        for key, value in row.items():
            cleaned_row[key] = value.strip() if isinstance(value, str) else value

        if cleaned_row not in cleaned_data:
            cleaned_data.append(cleaned_row)

    return cleaned_data
