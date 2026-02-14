# Makefile
.PHONY: help install dev build test lint format docker-up docker-down migrate seed backup restore

help:
	@echo 'Commands:'
	@echo '  make install     - نصب وابستگی‌ها'
	@echo '  make dev         - اجرا در محیط توسعه'
	@echo '  make build       - ساخت پروژه'
	@echo '  make test        - اجرای تست‌ها'
	@echo '  make lint        - بررسی کد'
	@echo '  make format      - فرمت کردن کد'
	@echo '  make docker-up   - راه‌اندازی سرویس‌ها با Docker'
	@echo '  make docker-down - توقف سرویس‌های Docker'
	@echo '  make migrate     - اجرای migrations'
	@echo '  make seed        - پر کردن دیتابیس با داده‌های اولیه'
	@echo '  make backup      - پشتیبان‌گیری'
	@echo '  make restore     - بازیابی از پشتیبان'

install:
	npm ci

dev:
	npm run dev

build:
	npm run build

test:
	npm run test

lint:
	npm run lint

format:
	npm run format

docker-up:
	docker-compose up -d
	docker-compose -f docker-compose.monitoring.yml up -d

docker-down:
	docker-compose down
	docker-compose -f docker-compose.monitoring.yml down

migrate:
	npx prisma migrate dev

seed:
	ts-node scripts/seed.ts

backup:
	ts-node scripts/backup.ts

restore:
	ts-node scripts/restore.ts $(ID)