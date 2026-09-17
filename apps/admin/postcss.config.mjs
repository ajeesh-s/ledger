/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    "postcss-preset-mantine": {},
    "postcss-simple-vars": {
      variables: {
        "mantine-breakpoint-xs": "23.5em",
        "mantine-breakpoint-sm": "40em",
        "mantine-breakpoint-md": "52em",
        "mantine-breakpoint-lg": "72em",
        "mantine-breakpoint-xl": "90em",
      },
    },
  },
};

export default config;
