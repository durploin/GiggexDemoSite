import { pgTable, serial, integer, timestamp, boolean, text, jsonb } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { users, credentialDocuments } from "./schema";

export const userDocuments = pgTable("user_documents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  documentTypeId: integer("document_type_id").notNull(),
  documentId: integer("document_id").notNull().references(() => credentialDocuments.id),
  isCurrent: boolean("is_current").notNull().default(false),
  version: integer("version").notNull(),
  status: text("status").notNull().default('pending'),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Define relationships
export const userDocumentsRelations = relations(userDocuments, ({ one }) => ({
  user: one(users, {
    fields: [userDocuments.userId],
    references: [users.id],
  }),
  document: one(credentialDocuments, {
    fields: [userDocuments.documentId],
    references: [credentialDocuments.id],
  }),
}));

// Define indexes
export const userDocumentsIndexes = {
  // Index for querying current version of a document type for a user
  currentVersionIdx: {
    name: "idx_user_documents_current_version",
    columns: ["user_id", "document_type_id", "is_current"],
  },
  // Index for version history queries
  versionHistoryIdx: {
    name: "idx_user_documents_version_history",
    columns: ["user_id", "document_type_id", "version"],
  },
};
