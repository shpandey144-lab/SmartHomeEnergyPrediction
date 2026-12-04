#!/usr/bin/env bash
# Render build script: install deps, collect static files, apply migrations.
set -o errexit

pip install --upgrade pip
pip install -r requirements.txt
python scripts/build_deploy_metadata.py

python manage.py collectstatic --no-input
python manage.py migrate --no-input
