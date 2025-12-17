# Docker Setup Guide

This guide explains how to run the Flash Card Game application using Docker and Docker Compose.

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) installed
- [Docker Compose](https://docs.docker.com/compose/install/) installed
- Git (for cloning the repository)

## Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/ethanltt/flash-card-game.git
cd flash-card-game
```

### 2. Configure Environment Variables

Copy the example environment file:

```bash
cp .env.docker .env.local
```

Edit `.env.local` if you need to customize any settings (optional):

```env
DB_USER=flash_card_user
DB_PASSWORD=flash_card_password
DB_NAME=flash_card_db
API_PORT=5000
FRONTEND_PORT=3000
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### 3. Build and Run the Containers

```bash
docker-compose up --build
```

This command will:
- Build the backend Docker image
- Build the frontend Docker image
- Create and start a PostgreSQL database container
- Start all services

**Note:** The first run may take a few minutes as Docker downloads base images and installs dependencies.

### 4. Access the Application

Once all services are running, you can access:

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Documentation**: http://localhost:5000/docs (Swagger UI)
- **Database**: localhost:5432 (PostgreSQL)

## Available Commands

### Start Services

```bash
# Build and start all services
docker-compose up --build

# Start services without rebuilding
docker-compose up

# Start services in the background
docker-compose up -d
```

### Stop Services

```bash
# Stop all running services
docker-compose down

# Stop and remove all containers, networks, and volumes
docker-compose down -v
```

### View Logs

```bash
# View logs from all services
docker-compose logs

# View logs from a specific service
docker-compose logs backend
docker-compose logs frontend
docker-compose logs db

# Follow logs in real-time
docker-compose logs -f
docker-compose logs -f backend
```

### Execute Commands in Containers

```bash
# Access backend shell
docker-compose exec backend /bin/bash

# Access frontend shell
docker-compose exec frontend /bin/sh

# Run Python commands in backend
docker-compose exec backend python -c "print('Hello')"

# Run npm commands in frontend
docker-compose exec frontend npm list
```

### Rebuild Services

```bash
# Rebuild a specific service
docker-compose up --build backend
docker-compose up --build frontend

# Rebuild all services
docker-compose up --build
```

## Troubleshooting

### Port Conflicts

If ports 3000, 5000, or 5432 are already in use, modify the port mappings in `docker-compose.yml`:

```yaml
ports:
  - "3001:3000"  # Change host port from 3000 to 3001
```

Or set environment variables:

```bash
FRONTEND_PORT=3001 API_PORT=5001 docker-compose up
```

### Database Connection Issues

If the backend can't connect to the database:

1. Check if the database container is running:
   ```bash
   docker-compose ps
   ```

2. View database logs:
   ```bash
   docker-compose logs db
   ```

3. Ensure the database is healthy:
   ```bash
   docker-compose exec db pg_isready -U flash_card_user
   ```

### Volume Permissions

On Linux systems, if you get permission errors with volumes:

```bash
# Fix ownership of volumes
sudo chown -R $USER:$USER backend frontend
```

### Rebuild from Scratch

If something goes wrong, clean up and start fresh:

```bash
# Remove all containers, networks, and volumes
docker-compose down -v

# Remove built images
docker rmi flash-card-game-backend flash-card-game-frontend

# Rebuild and restart
docker-compose up --build
```

## Development Workflow

### Hot Reload

The `docker-compose.yml` includes volume mounts for development:

- **Backend**: Changes to `/backend/app` will trigger auto-reload via `--reload` flag
- **Frontend**: Changes to `/frontend/src` will trigger hot reload in Next.js

### Database

PostgreSQL data persists in the `postgres_data` volume. To reset the database:

```bash
docker-compose down -v
docker-compose up
```

### Running Tests

```bash
# Run backend tests
docker-compose exec backend pytest

# Run frontend tests
docker-compose exec frontend npm test
```

## Production Considerations

For production deployment:

1. **Update environment variables** in `.env.local`:
   ```env
   SECRET_KEY=<generate-a-secure-random-key>
   NODE_ENV=production
   ```

2. **Use a production database**: Replace SQLite with PostgreSQL for the backend

3. **Set secure CORS origins**: Update `CORS` configuration in `backend/app/main.py`

4. **Enable HTTPS**: Use a reverse proxy like Nginx with SSL certificates

5. **Scale services**: Use Docker Swarm or Kubernetes for multiple replicas

6. **Persistent volumes**: Ensure database volumes are properly backed up

## Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [FastAPI with Docker](https://fastapi.tiangolo.com/deployment/docker/)
- [Next.js with Docker](https://nextjs.org/docs/deployment)
