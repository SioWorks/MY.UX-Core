import { definePart } from "@myux/kit";
import { GitHubBadge, GitHubMenu, GitHubNow } from "./GitHubMenu";
import { GitHubPage } from "./Page";
import { GitHubTile, useGitHubPieces } from "./Tile";
import { WayPicture } from "./Way";
import "./github.css";

// GITHUB, a module with a tab of its own: every repository as a way from the home to
// GitHub and out into the world (take B, the journey). Added to a home it makes the repositories'
// room there; a repository is fetched into it from its link on GitHub.
export default definePart({
  Tile: GitHubTile,
  sizes: ["m", "l", "s"],
  usePieces: useGitHubPieces,
  Badge: GitHubBadge,
  Menu: GitHubMenu,
  Now: GitHubNow,
  pages: [{ id: "way", title: "The way", Page: GitHubPage }],
  module: {
    what: "Your repositories: in your home, on GitHub, out in the world.",
    room: "github",
    guide: [
      {
        title: "Choose one, or paste a link",
        text: "Your own on GitHub, those you forked, those with your star. Or the link of any repository you may see.",
      },
      {
        title: "It comes to you",
        text: "Your computer's own git fetches it into github/, a folder for each. MY.UX runs nothing in it. One you only follow is on the page without files.",
      },
      {
        title: "What waits stands on top",
        text: "Files to commit, commits to push, a check that failed, a change somebody proposes. A press leads to where it is done, and nothing leaves your computer without one.",
      },
      {
        title: "Out into the world",
        text: "Look at every line before it goes. See why a check failed, and hand that to an AI. Publish a version.",
      },
      {
        title: "Take your home along",
        text: "The list goes with it. On another computer one press fetches a repository again.",
      },
    ],
    stays: "Take it out again at any time. Your repositories and their list stay in your home.",
    Picture: WayPicture,
  },
  icon: (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.7 6a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M4.7 18a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M14.7 9a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M7 8.3v7.4M17 11.3c0 3.2-4.5 2.6-8 4.9"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
});
