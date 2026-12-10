def validate_students(data):
    errors = []
    student_ids = []

    for row in data:
        sid = row.get("student_id", "")

        if not sid:
            errors.append("Missing student ID")

        elif sid in student_ids:
            errors.append(f"{sid}: Duplicate student ID")

        else:
            student_ids.append(sid)

        if not row.get("name"):
            errors.append(f"{sid}: Missing name")

        if not row.get("branch"):
            errors.append(f"{sid}: Missing branch")

        if row.get("semester") not in [
            "1", "2", "3", "4", "5", "6", "7", "8"
        ]:
            errors.append(f"{sid}: Invalid semester")

    return errors
def validate_attendance(data):
    errors = []

    for row in data:
        try:
            total = int(row["total_classes"])
            attended = int(row["attended"])

            if not 0 <= attended <= total:
                errors.append(f"Invalid attendance: {row}")

        except (ValueError, KeyError, TypeError):
            errors.append(f"Invalid attendance record: {row}")

    return errors


def validate_marks(data):
    errors = []

    for row in data:
        try:
            internals = float(row["internals"])
            endsem = float(row["endsem"])

            if not (0 <= internals <= 50 and
                    0 <= endsem <= 50):
                errors.append(f"Invalid marks: {row}")

        except (ValueError, KeyError, TypeError):
            errors.append(f"Invalid marks record: {row}")

    return errors