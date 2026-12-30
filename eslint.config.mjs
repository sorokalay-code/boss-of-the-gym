import { dirname, relative, resolve, sep } from "node:path";
import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const layers = ["shared", "entities", "features", "widgets", "pages", "app"];
const src = resolve("src");

const boundaries = {
  meta: { schema: [] },
  create(context) {
    const [layer, slice] = relative(src, context.filename).split(sep);
    const level = layers.indexOf(layer);
    function check(node) {
      const source = node.source;
      if (level < 0 || typeof source?.value !== "string") return;

      const specifier = source.value;
      const target = specifier.startsWith("@/")
        ? resolve(src, specifier.slice(2))
        : specifier.startsWith(".")
          ? resolve(dirname(context.filename), specifier)
          : null;
      if (!target) return;

      const [targetLayer, targetSlice, ...rest] = relative(src, target).split(
        sep,
      );
      const targetLevel = layers.indexOf(targetLayer);
      const sameSlice =
        targetLayer === layer &&
        (slice === targetSlice || layer === "app" || layer === "shared");
      if (sameSlice) return;
      const entityCrossApi =
        layer === "entities" &&
        targetLayer === layer &&
        rest.length === 2 &&
        rest[0] === "@x" &&
        rest[1] === slice;
      if (entityCrossApi) return;

      if (
        targetLevel < 0 ||
        targetLevel >= level ||
        (!targetSlice && targetLayer !== "shared") ||
        rest.length > 0
      ) {
        context.report({
          node: source,
          message: "Используйте публичный API слайса нижнего слоя FSD.",
        });
      }
    }

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};

export default tseslint.config(
  {
    ignores: [
      "dist/",
      "dist-e2e/",
      "playwright-report/",
      "test-results/",
      ".pnpm-store/",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { "react-hooks": reactHooks, fsd: { rules: { boundaries } } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "fsd/boundaries": "error",
    },
  },
);
