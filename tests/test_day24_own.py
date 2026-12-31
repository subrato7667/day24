import json
import shlex
from pathlib import Path

import yaml

from scripts.check_docker import instructions


def test_api_listens_on_all_container_interfaces():
    commands = [
        value
        for instruction, value in instructions(Path("Dockerfile").read_text(encoding="utf-8"))
        if instruction in ("CMD", "ENTRYPOINT")
    ]
    assert commands, "Dockerfile must start the API"
    command = commands[-1]
    args = json.loads(command) if command.startswith("[") else shlex.split(command)
    assert "app.api:app" in args
    assert "--host" in args and args[args.index("--host") + 1] == "0.0.0.0"


def test_dashboard_uses_api_service_address():
    compose = yaml.safe_load(Path("docker-compose.yml").read_text(encoding="utf-8"))
    environment = compose["services"]["dashboard"]["environment"]
    if isinstance(environment, list):
        environment = dict(item.split("=", 1) for item in environment if "=" in item)
    assert environment["STORE_API_URL"].rstrip("/") == "http://api:8000"
