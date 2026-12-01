import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ContentType } from "../../../src/shared/content-schema";
import { handleAdminRequest, type AdminDeps } from "./admin";
import type { AuthContext } from "./auth";
import type { ContentFile } from "./github";

/** In-memory repository content: `<type>/<id>` -> record. */
const files = new Map<string, Record<string, unknown>>();
let session: AuthContext;

vi.mock("./auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth")>();
  return { ...actual, verifySessionToken: vi.fn(async () => session) };
});

vi.mock("./github", () => {
  const file = (type: ContentType, id: string): ContentFile | undefined => {
    const record = files.get(`${type}/${id}`);
    return record ? { path: `${type}/${id}.json`, record, sha: `sha-${id}` } : undefined;
  };
  return {
    deleteRecord: vi.fn(),
    listRecords: vi.fn(async () => []),
    readRecord: vi.fn(async (_config, type: ContentType, id: string) => file(type, id)),
    writeRecord: vi.fn(async (_config, input: { type: ContentType; id: string; record: Record<string, unknown> }) => {
      files.set(`${input.type}/${input.id}`, input.record);
      return { commitSha: "commit-1", path: `${input.type}/${input.id}.json` };
    }),
  };
});

const send = vi.fn();

const deps = {
  auth: {},
  dynamodb: { send },
  github: { branch: "main", repo: "owner/repo", tokenParameterName: "/token" },
  ingestedTableName: "ingested",
  siteAdminOrgSlug: "unser-besigheim",
} as unknown as AdminDeps;

const termin = {
  beschreibung: "Adventskonzert mit Rock und Pop.",
  datum: "2026-12-13",
  gemeinde: "Löchgau",
  kategorie: "Kultur",
  ort: "Ev. Peterskirche, Löchgau",
  titel: "Adventskonzert",
  uhrzeit: "17:00",
};

async function freigeben(document: Record<string, unknown>) {
  const event = {
    body: JSON.stringify({ document, type: "veranstaltung" }),
    headers: { authorization: "Bearer token" },
    isBase64Encoded: false,
    rawPath: "/admin/freigabe/mail-1/freigeben",
    requestContext: { http: { method: "POST" } },
  } as unknown as APIGatewayProxyEventV2;
  const result = await handleAdminRequest(event, deps);
  return { body: JSON.parse(String(result.body)), status: result.statusCode };
}

describe("admin API: approving mail submissions", () => {
  beforeEach(() => {
    files.clear();
    files.set("verein/chorgemeinschaft-besigheim", {
      id: "chorgemeinschaft-besigheim",
      name: "Chorgemeinschaft Besigheim e.V.",
    });
    send.mockReset();
    send.mockImplementation(async (command: { constructor: { name: string } }) =>
      command.constructor.name === "GetCommand"
        ? { Item: { document: {}, id: "mail-1", status: "needs_review", type: "veranstaltung" } }
        : {},
    );
    session = { orgRole: "admin", orgSlug: "unser-besigheim", userId: "user_1" } as AuthContext;
  });

  it("publishes an event of an external organiser without a club link", async () => {
    const result = await freigeben({ ...termin, vereinId: "", vereinName: " Open Doors – The Choir " });

    expect(result.status).toBeLessThan(300);
    const record = files.get("veranstaltung/2026-12-13-17-00-adventskonzert");
    expect(record).toMatchObject({ gemeinde: "Löchgau", vereinName: "Open Doors – The Choir" });
    expect(record).not.toHaveProperty("vereinId");
  });

  it("still links the club when one is chosen", async () => {
    const result = await freigeben({ ...termin, vereinId: "chorgemeinschaft-besigheim", vereinName: "egal" });

    expect(result.status).toBeLessThan(300);
    expect(files.get("veranstaltung/2026-12-13-17-00-adventskonzert")).toMatchObject({
      vereinId: "chorgemeinschaft-besigheim",
      vereinName: "Chorgemeinschaft Besigheim e.V.",
    });
  });

  it("asks for a club or an external organiser when both are missing", async () => {
    const result = await freigeben({ ...termin, vereinId: "", vereinName: "" });

    expect(result.status).toBe(400);
    expect(result.body.details?.vereinId ?? JSON.stringify(result.body)).toMatch(/externen Veranstalter/);
  });
});
