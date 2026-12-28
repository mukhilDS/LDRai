import os
import secrets
import unittest
from unittest.mock import patch

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = secrets.token_hex(32)

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import Session
from jose import jwt
from main import app
from spaces import Base, CoupleMember, User, get_db
from models import Couple


class Features(unittest.TestCase):
    def test_auth_outage_is_readable_by_browser(self):
        from sqlalchemy.exc import OperationalError

        failure = OperationalError(None, None, Exception("private connection details"))
        with patch.object(self.db, "query", side_effect=failure):
            for route in ["login", "signup"]:
                for origin in ["http://localhost:3000", "http://127.0.0.1:3000"]:
                    response = TestClient(app).post(
                        "/auth/" + route,
                        headers={"Origin": origin},
                        json={"email": "test@example.test", "password": "unused", "name": "Test"},
                    )
                    self.assertEqual(response.status_code, 503)
                    self.assertEqual(response.headers["access-control-allow-origin"], origin)
                    self.assertNotIn("private connection details", response.text)

    def setUp(self):
        engine = create_engine(
            "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
        )
        Base.metadata.create_all(engine)
        self.db = Session(engine)
        self.addCleanup(self.db.close)
        app.dependency_overrides[get_db] = lambda: self.db
        self.addCleanup(app.dependency_overrides.clear)
        self.clients = []
        for i in range(4):
            if not i % 2:
                pair = Couple(invite_code=str(i))
                self.db.add(pair)
            u = User(email=str(i), name=str(i), hashed_password="unused")
            self.db.add(u)
            self.db.flush()
            self.db.add(CoupleMember(user_id=u.id, couple_id=pair.id))
            token = jwt.encode({"sub": str(u.id)}, os.environ["SECRET_KEY"])
            self.clients.append(
                TestClient(app, headers={"Authorization": "Bearer " + token})
            )
        self.db.commit()
        self.a, self.b, self.c, _ = self.clients

    def post(self, route, client=None, **body):
        res = (client or self.a).post("/spaces/" + route, json=body)
        self.assertEqual(res.status_code, 200, res.text)
        return res.json()

    def rows(self, client):
        return client.get("/spaces").json()

    @patch("spaces.generate", return_value="Perhaps|||Hello")
    def test_communication(self, ai):
        self.post("notes/mind", text="private")
        self.assertEqual([], self.rows(self.b))
        for kind in ["mind", "translator"]:
            self.assertEqual(self.post("assist/" + kind, text="Hi")["draft"], "Hello")
        self.post("notes/message", text="edited")
        self.post("notes/echo", text="excluded")
        self.post("notes/echo", text="included", approved=True)
        self.post("assist/echo", self.b)
        self.assertEqual(ai.call_args.args[1], "included")
        self.assertEqual(len(self.rows(self.b)), 3)
        self.assertEqual(self.rows(self.c), [])

    @patch("spaces.generate", return_value="beach")
    def test_timeline(self, ai):
        for kind in ["memory", "day"]:
            self.post(
                "events/" + kind,
                day="2025-01-01",
                text="At the beach",
                zone="UTC",
                approved=True,
            )
        for period in ["2025", "2025-01", "2025-01-01"]:
            self.post("recap", period=period)
        route = "finish/" + self.post("quiz")["id"]
        self.post(route, values=["2025-01-01", "beach"])
        self.assertNotIn("key", self.rows(self.b)[0]["data"])
        for client in [self.a, self.c]:
            self.assertEqual(
                client.post(
                    "/spaces/" + route, json={"values": ["2025-01-01", "beach"]}
                ).status_code,
                422,
            )
        self.post(route, self.b, values=["2025-01-01", "other"])
        self.assertEqual(
            self.rows(self.a)[0]["data"]["scores"], {"You": 2, "Partner": 1}
        )

    @patch("spaces.generate", return_value="idea")
    def test_schedules(self, ai):
        self.post("preferences", self.b, text="books")
        self.post("ideas/surprise")
        self.assertEqual(ai.call_args.args[1], "books")
        self.post("ideas/letter", text="hello")
        from datetime import datetime, timezone, timedelta

        future = datetime.now(timezone.utc) + timedelta(days=1)
        for kind in ["letter", "surprise"]:
            self.post("schedule/" + kind, text="hidden", unlock=future.isoformat())
        self.assertEqual(len(self.rows(self.b)), 2)
        self.assertNotIn("hidden", str(self.rows(self.b)))
        self.assertNotIn("hidden", str(self.rows(self.a)))
        with patch("spaces.now", return_value=future):
            self.assertEqual(str(self.rows(self.b)).count("hidden"), 2)
        for freq in ["daily", "weekly"]:
            route = "finish/" + self.post("mission/" + freq)["id"]
            for count, client in enumerate([self.a, self.b], 1):
                self.post(route, client)
                self.assertEqual(self.rows(client)[0]["data"]["count"], count)

    @patch("spaces.generate", return_value="A story")
    def test_story(self, ai):
        text = self.post("fiction/draft", text="same city")["draft"]
        self.post("fiction/save", text=text)
        self.assertFalse(self.rows(self.b))
        self.post("fiction/save", text=text, share=True)
        self.assertEqual(len(self.rows(self.b)), 1)

    def test_media_release(self):
        from datetime import datetime, timezone, timedelta

        future = datetime.now(timezone.utc) + timedelta(days=1)
        image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL5kAAAAASUVORK5CYII="
        result = self.post(
            "schedule/letter", text="letter", media=image, unlock=future.isoformat()
        )
        url = "/spaces/media/" + result["id"]
        for client in self.clients:
            self.assertEqual(client.get(url).status_code, 404)
        with patch("spaces.now", return_value=future):
            for client in self.clients:
                self.assertEqual(
                    client.get(url).status_code, 200 if client is self.b else 404
                )
        self.assertEqual(
            self.a.post("/spaces/notes/echo", json={"media": "bad"}).status_code, 422
        )
        self.assertEqual(
            self.a.post(
                "/spaces/schedule/letter",
                json={"text": "test", "unlock": "2001-01-01T00:00:00Z"},
            ).status_code,
            422,
        )
        self.assertIn(TestClient(app).get("/spaces").status_code, (401, 403))

    @patch("spaces.generate", return_value="imaginary")
    def test_unsupported_clue(self, ai):
        self.post(
            "events/memory",
            day="2025-01-01",
            text="At the beach",
            zone="UTC",
            approved=True,
        )
        self.assertEqual(self.a.post("/spaces/quiz").status_code, 422)
        self.assertEqual(len(self.rows(self.a)), 1)
