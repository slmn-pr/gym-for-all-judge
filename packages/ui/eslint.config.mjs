import base from "@repo/config/eslint.base";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  ...base,
  {
    plugins: {
      "react-hooks": reactHooks,
    },
  },
];
