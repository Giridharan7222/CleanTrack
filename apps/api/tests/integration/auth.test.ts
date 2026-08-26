import request from "supertest";
import app from "../../src/app";
import { User } from "../../src/models";
import { createEquipment, cleaningRecordPayload } from "../setup/factories";

/**
 * Authentication behaviour.
 *
 * The emphasis is on the properties that matter if this is wrong: the digest
 * never leaves the server, a failed login says nothing about which accounts
 * exist, the audit trail records the *session's* identity rather than anything
 * the client claims, and protected routes are genuinely closed.
 */

const PASSWORD = "correct-horse-battery";

/**
 * Not `async`: returning supertest's Test rather than a Promise is what lets
 * callers chain `.expect(...)` before awaiting.
 */
function signup(overrides: Partial<Record<string, string>> = {}) {
  return request(app)
    .post("/api/auth/signup")
    .send({
      name: "Priya Nair",
      email: "priya@cleantrack.test",
      password: PASSWORD,
      role: "SUPERVISOR",
      ...overrides,
    });
}

/** The session cookie from a response, ready to replay on the next request. */
function sessionCookie(response: request.Response): string {
  const raw = response.headers["set-cookie"] as unknown as string[] | undefined;
  return (raw ?? []).join("; ");
}

describe("authentication", () => {
  describe("POST /api/auth/signup", () => {
    it("creates an account and signs the user in", async () => {
      const response = await signup().expect(201);

      expect(response.body.data).toMatchObject({
        name: "Priya Nair",
        email: "priya@cleantrack.test",
        role: "SUPERVISOR",
      });
      expect(sessionCookie(response)).toContain("cleantrack_session=");
    });

    it("never returns the password or its hash", async () => {
      const response = await signup().expect(201);

      expect(response.body.data).not.toHaveProperty("passwordHash");
      expect(response.body.data).not.toHaveProperty("password_hash");
      expect(JSON.stringify(response.body)).not.toContain(PASSWORD);
    });

    it("stores a bcrypt digest rather than the password", async () => {
      await signup().expect(201);

      const stored = await User.scope("withPassword").findOne({
        where: { email: "priya@cleantrack.test" },
      });

      expect(stored!.passwordHash).not.toBe(PASSWORD);
      expect(stored!.passwordHash).toMatch(/^\$2[aby]\$\d{2}\$/);
    });

    it("issues an httpOnly cookie so script cannot read the session", async () => {
      const response = await signup().expect(201);
      const cookie = sessionCookie(response);

      expect(cookie).toContain("HttpOnly");
      expect(cookie).toContain("SameSite=Lax");
    });

    it("lower-cases the email so one person cannot register twice", async () => {
      await signup({ email: "Priya.Nair@CleanTrack.test" }).expect(201);

      const stored = await User.findOne({ where: { email: "priya.nair@cleantrack.test" } });
      expect(stored).not.toBeNull();

      await signup({ email: "PRIYA.NAIR@cleantrack.test" }).expect(409);
    });

    it("409s on an email already registered", async () => {
      await signup().expect(201);

      const response = await signup({ name: "Someone Else" }).expect(409);
      expect(response.body.error.code).toBe("CONFLICT");
    });

    it("422s on a password below the length floor", async () => {
      const response = await signup({ password: "short" }).expect(422);

      expect(response.body.error.fields.password).toBe("Password must be at least 12 characters");
    });

    it("422s on a malformed email", async () => {
      const response = await signup({ email: "not-an-email" }).expect(422);

      expect(response.body.error.fields.email).toBe("Enter a valid email address");
    });
  });

  describe("POST /api/auth/login", () => {
    it("signs in with the right password", async () => {
      await signup().expect(201);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ email: "priya@cleantrack.test", password: PASSWORD })
        .expect(200);

      expect(response.body.data.email).toBe("priya@cleantrack.test");
      expect(sessionCookie(response)).toContain("cleantrack_session=");
    });

    it("rejects the wrong password", async () => {
      await signup().expect(201);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ email: "priya@cleantrack.test", password: "not-the-password" })
        .expect(401);

      expect(response.body.error.code).toBe("UNAUTHORIZED");
    });

    /**
     * The message must be identical whether or not the account exists. Anything
     * else turns the login form into a way to discover who has an account here.
     */
    it("gives the same answer for an unknown account as for a wrong password", async () => {
      await signup().expect(201);

      const wrongPassword = await request(app)
        .post("/api/auth/login")
        .send({ email: "priya@cleantrack.test", password: "not-the-password" })
        .expect(401);

      const unknownAccount = await request(app)
        .post("/api/auth/login")
        .send({ email: "nobody@cleantrack.test", password: PASSWORD })
        .expect(401);

      expect(unknownAccount.body).toEqual(wrongPassword.body);
    });

    it("accepts a differently cased email", async () => {
      await signup().expect(201);

      await request(app)
        .post("/api/auth/login")
        .send({ email: "PRIYA@CleanTrack.test", password: PASSWORD })
        .expect(200);
    });
  });

  describe("GET /api/auth/me", () => {
    it("returns null when nobody is signed in", async () => {
      const response = await request(app).get("/api/auth/me").expect(200);
      expect(response.body.data).toBeNull();
    });

    it("returns the signed-in user", async () => {
      const cookie = sessionCookie(await signup().expect(201));

      const response = await request(app).get("/api/auth/me").set("Cookie", cookie).expect(200);
      expect(response.body.data.email).toBe("priya@cleantrack.test");
    });

    it("returns null for a tampered token rather than erroring", async () => {
      const response = await request(app)
        .get("/api/auth/me")
        .set("Cookie", "cleantrack_session=not.a.valid.token")
        .expect(200);

      expect(response.body.data).toBeNull();
    });
  });

  describe("POST /api/auth/logout", () => {
    it("clears the session", async () => {
      const cookie = sessionCookie(await signup().expect(201));

      const response = await request(app)
        .post("/api/auth/logout")
        .set("Cookie", cookie)
        .expect(200);

      // An expiry in the past is how a cookie is deleted.
      expect(sessionCookie(response)).toMatch(/cleantrack_session=;/);
    });

    it("succeeds without a session, so an expired tab can still sign out", async () => {
      await request(app).post("/api/auth/logout").expect(200);
    });
  });

  describe("protected routes", () => {
    it("401s every resource route without a session", async () => {
      for (const path of ["/api/equipment", "/api/cleaning-records/some-id"]) {
        const response = await request(app).get(path).expect(401);
        expect(response.body.error.code).toBe("UNAUTHORIZED");
      }
    });

    it("401s on a token signed with the wrong secret", async () => {
      await request(app)
        .get("/api/equipment")
        .set("Cookie", "cleantrack_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.forged")
        .expect(401);
    });

    it("allows the request once signed in", async () => {
      const cookie = sessionCookie(await signup().expect(201));

      await request(app).get("/api/equipment").set("Cookie", cookie).expect(200);
    });

    it("401s after the account behind a valid token is deleted", async () => {
      const cookie = sessionCookie(await signup().expect(201));
      await User.destroy({ where: { email: "priya@cleantrack.test" } });

      await request(app).get("/api/equipment").set("Cookie", cookie).expect(401);
    });
  });

  describe("audit attribution", () => {
    it("records the session's identity, not anything the client sends", async () => {
      const cookie = sessionCookie(await signup().expect(201));
      const equipment = await createEquipment();

      const created = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", cookie)
        // A client trying to attribute the change to someone else.
        .send({ ...cleaningRecordPayload({ cleanedBy: "John Mathew" }), changedBy: "Someone Else" })
        .expect(201);

      const audit = await request(app)
        .get(`/api/cleaning-records/${created.body.data.id}/audit`)
        .set("Cookie", cookie)
        .expect(200);

      const entry = audit.body.data[0];
      expect(entry.changedBy).toBe("Priya Nair");
      expect(entry.changedById).toEqual(expect.any(String));
      // cleanedBy is a property of the record and is whatever was submitted;
      // changedBy is a property of the session and is not.
      expect(created.body.data.cleanedBy).toBe("John Mathew");
    });

    it("links the entry to the acting account", async () => {
      const signupResponse = await signup().expect(201);
      const cookie = sessionCookie(signupResponse);
      const equipment = await createEquipment();

      const created = await request(app)
        .post(`/api/equipment/${equipment.id}/cleaning-records`)
        .set("Cookie", cookie)
        .send(cleaningRecordPayload())
        .expect(201);

      const audit = await request(app)
        .get(`/api/cleaning-records/${created.body.data.id}/audit`)
        .set("Cookie", cookie)
        .expect(200);

      expect(audit.body.data[0].changedById).toBe(signupResponse.body.data.id);
    });
  });
});
