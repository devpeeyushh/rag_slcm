import json
from slcm_data.pipeline import load_data

def generate_metadata():
    data = load_data()
    metadata = {}

    for name, records in data.items():
        metadata[name] = {
            "source": f"data/{name}.csv",
            "record_count": len(records),
            "columns": list(records[0].keys()) if records else []
        }

    with open("data/metadata.json", "w") as file:
        json.dump(metadata, file, indent=4)

    print("Metadata generated successfully")

if __name__ == "__main__":
    generate_metadata()