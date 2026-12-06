import type { MDXComponents } from "mdx/types";
import { Media } from "@/components/Media";

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    ...components,
    // ![alt](/uploads/demo.mp4) in an essay renders a video player;
    // image paths render as plain images.
    img: (props) => (
      <Media
        src={typeof props.src === "string" ? props.src : ""}
        alt={props.alt ?? ""}
        className="my-6 max-w-full rounded-sm border border-ink/15"
      />
    ),
    // external links leave the site in a new tab
    a: (props) => {
      const href = typeof props.href === "string" ? props.href : "";
      const external = /^https?:\/\//.test(href);
      return (
        <a
          {...props}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
        />
      );
    },
  };
}
