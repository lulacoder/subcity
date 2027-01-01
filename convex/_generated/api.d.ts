/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as areas from "../areas.js";
import type * as auth from "../auth.js";
import type * as crons from "../crons.js";
import type * as feedback from "../feedback.js";
import type * as file_cleanup from "../file_cleanup.js";
import type * as files from "../files.js";
import type * as folders from "../folders.js";
import type * as http from "../http.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_feedback from "../lib/feedback.js";
import type * as lib_file_storage from "../lib/file_storage.js";
import type * as lib_file_types from "../lib/file_types.js";
import type * as lib_folders from "../lib/folders.js";
import type * as lib_links from "../lib/links.js";
import type * as seed from "../seed.js";
import type * as surveys from "../surveys.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  areas: typeof areas;
  auth: typeof auth;
  crons: typeof crons;
  feedback: typeof feedback;
  file_cleanup: typeof file_cleanup;
  files: typeof files;
  folders: typeof folders;
  http: typeof http;
  "lib/auth": typeof lib_auth;
  "lib/feedback": typeof lib_feedback;
  "lib/file_storage": typeof lib_file_storage;
  "lib/file_types": typeof lib_file_types;
  "lib/folders": typeof lib_folders;
  "lib/links": typeof lib_links;
  seed: typeof seed;
  surveys: typeof surveys;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("../betterAuth/_generated/component.js").ComponentApi<"betterAuth">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
