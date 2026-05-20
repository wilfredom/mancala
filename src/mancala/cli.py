import argparse
import sys
from mancala.ai.minimax import MinimaxAgent, RandomAgent
from mancala.ui.prompts import HumanAgent
from mancala.game import play


def main() -> None:
    parser = argparse.ArgumentParser(description="Mancala (Kalah variant)")
    parser.add_argument(
        "--mode",
        choices=["pvp", "human-vs-ai", "ai-vs-ai"],
        default="human-vs-ai",
        help="Game mode (default: human-vs-ai)",
    )
    parser.add_argument("--pits", type=int, default=6, help="Pits per side (default: 6)")
    parser.add_argument("--stones", type=int, default=4, help="Stones per pit (default: 4)")
    parser.add_argument("--depth", type=int, default=6, help="AI search depth (default: 6)")
    parser.add_argument(
        "--ai-first",
        action="store_true",
        help="In human-vs-ai mode, AI plays as Player 1 (moves first)",
    )
    args = parser.parse_args()

    if args.pits < 1 or args.stones < 1:
        print("--pits and --stones must be >= 1", file=sys.stderr)
        sys.exit(1)

    if args.mode == "pvp":
        agent0 = HumanAgent(player=0)
        agent1 = HumanAgent(player=1)
    elif args.mode == "human-vs-ai":
        if args.ai_first:
            agent0 = MinimaxAgent(depth=args.depth, player=0)
            agent1 = HumanAgent(player=1)
        else:
            agent0 = HumanAgent(player=0)
            agent1 = MinimaxAgent(depth=args.depth, player=1)
    else:  # ai-vs-ai
        agent0 = MinimaxAgent(depth=args.depth, player=0)
        agent1 = MinimaxAgent(depth=args.depth, player=1)

    try:
        play(agent0, agent1, n=args.pits, stones=args.stones)
    except KeyboardInterrupt:
        print("\nGame interrupted.")
