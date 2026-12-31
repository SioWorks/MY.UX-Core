import { definePart } from "@myux/kit";
import { GitHubBadge, GitHubMenu, GitHubNow } from "./GitHubMenu";
import { GitHubPage } from "./Page";
import { GitHubTile, useGitHubPieces } from "./Tile";
import { WayPicture } from "./Way";
import "./github.css";

// GITHUB, a module with a tab of its own: every repository as a way from the home to
// GitHub and out into the world (the journey). Added to a home it makes the repositories'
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
        text: "Pick one of your own, a fork, or one you starred. Or paste the link of any repository you're allowed to see.",
      },
      {
        title: "It's downloaded",
        text: "Your computer's own git downloads it into github/, each into its own folder. MY.UX runs nothing in it. One you only follow is listed without its files.",
      },
      {
        title: "What's waiting is at the top",
        text: "Files to commit, commits to push, a failed check, a pull request. One click takes you there, and nothing leaves your computer until you click.",
      },
      {
        title: "Out into the world",
        text: "Read every line before it goes out. See why a check failed and hand that to an AI. Publish a version.",
      },
      {
        title: "Take your home along",
        text: "Your list of repositories goes with it. On another computer, one click downloads a repository again.",
      },
    ],
    stays: "You can remove it any time. Your repositories and the list stay in your home.",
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
