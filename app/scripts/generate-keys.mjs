#!/usr/bin/env node
import { generateKeyPairSync } from "node:crypto";

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

const escapedPriv = privateKey.trim().replace(/\n/g, "\\n");
const escapedPub = publicKey.trim().replace(/\n/g, "\\n");

console.log("# Paste these into your .env or Dokploy environment variables:");
console.log(`JWT_KEY_ID="cga-key-${Date.now()}"`);
console.log(`JWT_PRIVATE_KEY="${escapedPriv}"`);
console.log(`JWT_PUBLIC_KEY="${escapedPub}"`);
