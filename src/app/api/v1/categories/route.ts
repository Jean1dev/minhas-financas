import { apiRoute } from "@/server/api";
import { createCategorySchema, findOrCreateCategory, listCategories } from "@/server/categories";

const bodySchema = createCategorySchema.extend({
  icon: createCategorySchema.shape.icon.default("tag"),
  color: createCategorySchema.shape.color.default("#787878"),
});

export const GET = apiRoute(async (userId) => ({ body: { categories: await listCategories(userId) } }));

export const POST = apiRoute(async (userId, request) => {
  const input = bodySchema.parse(await request.json());
  const { category, created } = await findOrCreateCategory(userId, input);
  return { status: created ? 201 : 200, body: { category, created } };
});
