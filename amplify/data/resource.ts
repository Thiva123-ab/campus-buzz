import { a, defineData, type ClientSchema } from "@aws-amplify/backend";

const schema = a.schema({
  Event: a
    .model({
      title: a.string().required(),
      description: a.string(),
      location: a.string(),
      date: a.date(),
      time: a.string(),
      category: a.string(),
      capacity: a.integer(),
      imagePath: a.string(),
    })
    .authorization((allow) => [
      allow.owner(),
      allow.authenticated().to(["read"]),
      allow.group("ADMINS").to(["read", "delete"]),
    ]),
  Attendance: a
    .model({ eventId: a.id().required(), name: a.string() })
    .authorization((allow) => [
      allow.owner(),
      allow.authenticated().to(["read"]),
    ]),
  Comment: a
    .model({ eventId: a.id().required(), name: a.string(), text: a.string().required() })
    .authorization((allow) => [
      allow.owner(),
      allow.authenticated().to(["read"]),
      allow.group("ADMINS").to(["delete"]),
    ]),
  Approval: a
    .model({ eventId: a.id().required() })
    .identifier(["eventId"])
    .authorization((allow) => [
      allow.authenticated().to(["read"]),
      allow.group("ADMINS"),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: "userPool" },
});
