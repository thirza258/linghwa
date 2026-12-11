.PHONY: dev backend frontend build test compose-up compose-down logs

backend:
	cd backend && ../.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

frontend:
	cd frontend && npm start

dev:
	@echo "Run 'make backend' and 'make frontend' in two terminals."

build:
	cd frontend && npm run build

test:
	cd backend && ../.venv/bin/python -m pytest tests -q

compose-up:
	docker compose up --build -d

compose-down:
	docker compose down

logs:
	docker compose logs -f backend frontend
