/**
 * Pure, deterministic validation of the RAD configuration (config/rad.ts).
 *
 * Kept free of any Sails dependency so it can be unit-tested without lifting
 * the app. The validate-rad-config helper and config/bootstrap.ts use it.
 */
import type { RadConfig } from '../types/domain';

export interface RadConfigValidationResult {
  valid: boolean;
  errors: string[];
}

type CollectionName = keyof RadConfig;

interface CollectionRule {
  name: CollectionName;
  requiredFields: readonly string[];
  referencesCategory: boolean;
}

export const RAD_COLLECTION_RULES: readonly CollectionRule[] = [
  { name: 'categories', requiredFields: ['id', 'name', 'description'], referencesCategory: false },
  { name: 'newsSources', requiredFields: ['id', 'name', 'url', 'categoryId'], referencesCategory: true },
  {
    name: 'tools',
    requiredFields: ['id', 'name', 'description', 'url', 'categoryId'],
    referencesCategory: true,
  },
  {
    name: 'knowledgeBase',
    requiredFields: ['id', 'title', 'summary', 'url', 'categoryId'],
    referencesCategory: true,
  },
];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function typeName(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function describeItem(collection: string, index: number, item: unknown): string {
  const idPart = isPlainObject(item) && isNonEmptyString(item.id) ? ` (id "${item.id}")` : '';
  return `${collection}[${index}]${idPart}`;
}

/**
 * Validates a RAD configuration object. Reports:
 * - a collection that is missing or not an array;
 * - an item that is not an object;
 * - a required field that is missing, not a string or an empty string;
 * - duplicate ids within a collection;
 * - a categoryId that does not match an existing category id.
 *
 * Every message names the collection, the item index (and id when known) and the field.
 */
export function validateRadConfig(config: unknown): RadConfigValidationResult {
  const errors: string[] = [];

  if (!isPlainObject(config)) {
    return {
      valid: false,
      errors: [
        `config: expected an object with categories, newsSources, tools and knowledgeBase arrays (got ${typeName(config)})`,
      ],
    };
  }

  const categoryIds = new Set<string>();
  const rawCategories = config.categories;
  const categoriesUsable = Array.isArray(rawCategories);
  if (Array.isArray(rawCategories)) {
    for (const category of rawCategories as unknown[]) {
      if (isPlainObject(category) && isNonEmptyString(category.id)) {
        categoryIds.add(category.id);
      }
    }
  }

  for (const rule of RAD_COLLECTION_RULES) {
    const collection: unknown = config[rule.name];

    if (collection === undefined || collection === null) {
      errors.push(`${rule.name}: collection is missing (field "${rule.name}" must be an array)`);
      continue;
    }
    if (!Array.isArray(collection)) {
      errors.push(
        `${rule.name}: collection must be an array (field "${rule.name}" is ${typeName(collection)})`,
      );
      continue;
    }

    const firstIndexById = new Map<string, number>();

    (collection as unknown[]).forEach((item, index) => {
      const label = describeItem(rule.name, index, item);

      if (!isPlainObject(item)) {
        errors.push(`${label}: item must be an object (got ${typeName(item)})`);
        return;
      }

      for (const field of rule.requiredFields) {
        const value = item[field];
        if (value === undefined || value === null) {
          errors.push(`${label}.${field}: required field is missing`);
        } else if (typeof value !== 'string') {
          errors.push(`${label}.${field}: required field must be a string (got ${typeName(value)})`);
        } else if (value.trim() === '') {
          errors.push(`${label}.${field}: required field must not be an empty string`);
        }
      }

      if (isNonEmptyString(item.id)) {
        const firstIndex = firstIndexById.get(item.id);
        if (firstIndex !== undefined) {
          errors.push(
            `${label}.id: duplicate id "${item.id}" (already used by ${rule.name}[${firstIndex}]); ids must be unique within ${rule.name}`,
          );
        } else {
          firstIndexById.set(item.id, index);
        }
      }

      if (
        rule.referencesCategory &&
        categoriesUsable &&
        isNonEmptyString(item.categoryId) &&
        !categoryIds.has(item.categoryId)
      ) {
        errors.push(
          `${label}.categoryId: "${item.categoryId}" does not match any id in categories`,
        );
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

/** Builds the single, human-readable error message logged at startup. */
export function formatInvalidRadConfigMessage(errors: readonly string[]): string {
  const count = errors.length;
  const lines = errors.map((error) => `  - ${error}`).join('\n');
  return (
    `Invalid RAD configuration in config/rad.ts (${count} error${count === 1 ? '' : 's'}). ` +
    `Fix config/rad.ts and restart the app:\n${lines}`
  );
}
