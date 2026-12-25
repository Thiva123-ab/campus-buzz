import { a, defineData, type ClientSchema } from "@aws-amplify/backend";

const schema = a.schema({
  Event: a
    .model({
      title: a.string().required(),
      description: a.string(),
      location: a.string(),
      date: a.date(),
      imagePath: a.string(),
    })
    .authorization((allow) => [
      allow.owner(),
      allow.authenticated().to(["read"]),
    ]),
  Attendance: a
    .model({
      eventId: a.id().required(),
    })
    .authorization((allow) => [
      allow.owner(),
      allow.authenticated().to(["read"]),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: "userPool" },
});