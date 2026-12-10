from slcm_data.parsers.csv_parser import read_csv
from slcm_data.cleaner import clean_data
from slcm_data.validator import (
    validate_students,
    validate_attendance,
    validate_marks
)

def load_data():
    datasets = {}

    for name in [
        "students", "attendance", "marks",
        "courses", "faculty", "timetable"
    ]:
        raw = read_csv(f"data/{name}.csv")
        datasets[name] = clean_data(raw)

    return datasets


def main():
    data = load_data()

    for name, records in data.items():
        print(name, ":", len(records), "records")

    validators = {
        "students": validate_students,
        "attendance": validate_attendance,
        "marks": validate_marks
    }

    for name, validator in validators.items():
        errors = validator(data[name])
        print(name, ":", len(errors), "errors")
        print(errors[:3])


if __name__ == "__main__":
    main()