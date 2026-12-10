# SLCM Data Module

Data processing module for a RAG-based Student Lifecycle Management System.

## Features
- Synthetic student data across eight engineering branches
- CSV parsing and basic PDF text extraction
- Data cleaning and duplicate removal
- Basic student, attendance and marks validation
- Automated metadata generation
- Unit testing

## Datasets
- Students
- Attendance
- Marks
- Courses
- Faculty
- Timetable

All datasets contain fictional sample information.

## Setup
`uv sync`

## Run Pipeline
`uv run python -m slcm_data.pipeline`

## Generate Metadata
`uv run python -m slcm_data.metadata`

## Run Tests
`uv run pytest -v`

## Pending Work
- RAG integration
- Complete data validation
- Evaluation dataset
- Further parser testing