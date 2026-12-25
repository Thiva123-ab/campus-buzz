import { defineStorage } from "@aws-amplify/backend";

export const storage = defineStorage({
  name: "campusBuzzImages",
  access: (allow) => ({
    "event-images/{entity_id}/*": [
      allow.authenticated.to(["read"]),
      allow.entity("identity").to(["read", "write", "delete"]),
    ],
  }),
});
