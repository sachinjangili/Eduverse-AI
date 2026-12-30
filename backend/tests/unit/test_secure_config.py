import unittest

from pydantic import ValidationError

from app.core.config import Settings


class SecureSettingsTest(unittest.TestCase):
    def settings(self, **kwargs):
        return Settings(_env_file=None, **kwargs)

    def test_development_generates_unique_secret(self):
        one = self.settings(APP_ENV="development", SECRET_KEY="")
        two = self.settings(APP_ENV="development", SECRET_KEY="")
        self.assertGreaterEqual(len(one.SECRET_KEY), 32)
        self.assertNotEqual(one.SECRET_KEY, two.SECRET_KEY)

    def test_production_requires_secret(self):
        with self.assertRaises(ValidationError):
            self.settings(APP_ENV="production", DEBUG=False, SECRET_KEY="")

    def test_production_disables_debug(self):
        with self.assertRaises(ValidationError):
            self.settings(APP_ENV="production", DEBUG=True, SECRET_KEY="x" * 40)

    def test_wildcard_cors_rejected(self):
        with self.assertRaises(ValidationError):
            self.settings(APP_ENV="development", SECRET_KEY="x" * 40, CORS_ORIGINS=["*"])

    def test_production_accepts_configuration(self):
        settings = self.settings(APP_ENV="production", DEBUG=False, SECRET_KEY="x" * 40)
        self.assertFalse(settings.DEBUG)
        self.assertNotIn("*", settings.CORS_ORIGINS)
