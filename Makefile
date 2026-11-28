.PHONY: up down logs migrate seed dev-frontend typecheck test-agent

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs --tail=100 -f

migrate:
	docker compose exec backend alembic upgrade head

seed:
	docker compose exec backend python -m app.seed

dev-frontend:
	cd frontend && npm run dev

typecheck:
	cd frontend && npx tsc --noEmit --incremental false

test-agent:
	cd agent && cargo test --locked
