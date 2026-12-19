FROM python:3.13-alpine
WORKDIR /app
COPY server.py ./
COPY static ./static
ENV DB_PATH=/data/household.db PORT=8080 PYTHONUNBUFFERED=1
VOLUME /data
EXPOSE 8080
CMD ["python3", "server.py"]
