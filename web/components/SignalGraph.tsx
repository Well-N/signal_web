"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { storyDisplayTitle } from "../lib/story-title";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import type { ForceGraphMethods, ForceGraphProps } from "react-force-graph-2d";
import type { GraphEdge, Story } from "../lib/types";
import { useLocale } from "./LocaleProvider";
import { ScoreBadge } from "./ScoreBadge";

const ForceGraph2D = dynamic(async () => {
  const { default: Graph } = await import("react-force-graph-2d");
  return function GraphCanvas({ instance, ...props }: ForceGraphProps & {
    instance: MutableRefObject<ForceGraphMethods | undefined>;
  }) {
    return <Graph {...props} ref={instance} />;
  };
}, { ssr: false });

function radiusFor(score: number) {
  const radius = score >= 8 ? 9 + (score - 8) * 1.8 : 2.8 + Math.max(0, score) * 0.38;
  return radius * 3;
}

function scoreLevel(score: number) {
  if (score >= 8) return 4;
  if (score >= 7) return 3;
  if (score >= 6) return 2;
  return score >= 4 ? 1 : 0;
}

const NODE_COLORS = [
  "--graph-node-soft",
  "--graph-node-low",
  "--graph-node-mid",
  "--graph-node-high",
  "--graph-important",
] as const;

type Props = {
  stories: Story[];
  edges: GraphEdge[];
  height?: number;
  title?: string;
  caption?: string;
};

function token(name: string, element?: Element | null) {
  if (typeof window === "undefined") return "";
  const node = element ?? document.documentElement;
  return getComputedStyle(node).getPropertyValue(name).trim();
}

type GraphPalette = { nodes: string[]; link: string };

function readGraphPalette(surface: Element | null): GraphPalette {
  return {
    nodes: NODE_COLORS.map((name) => token(name, surface)),
    link: token("--graph-link", surface),
  };
}

export function SignalGraph({
  stories,
  edges,
  height = 520,
  title,
  caption,
}: Props) {
  const { t, language } = useLocale();
  const heading = title ?? t("关系网络", "Story network");
  const [selected, setSelected] = useState<Story | null>(null);
  const [width, setWidth] = useState(0);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const graph = useRef<ForceGraphMethods | undefined>(undefined);
  const fitted = useRef<Story[] | null>(null);
  const configuredGraph = useRef<ForceGraphMethods | undefined>(undefined);
  const graphPalette = useRef<GraphPalette | null>(null);

  const palette = () => {
    const current = graphPalette.current;
    // The palette is read from CSS variables, so it can only be built in the browser.
    // Rebuild it when the theme reloads tokens or hot reload replaces the cached shape.
    if (!current || !Array.isArray(current.nodes) || current.nodes.length !== NODE_COLORS.length) {
      graphPalette.current = readGraphPalette(surfaceRef.current);
    }
    return graphPalette.current as GraphPalette;
  };

  useLayoutEffect(() => {
    graphPalette.current = readGraphPalette(surfaceRef.current);
    const observer = new MutationObserver(() => {
      graphPalette.current = readGraphPalette(surfaceRef.current);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = surfaceRef.current;
    if (!element) return;
    // D3 leaves a wheel event uncancelled when the zoom is already at its limit.
    const keepWheelInGraph = (event: WheelEvent) => event.preventDefault();
    element.addEventListener("wheel", keepWheelInGraph, { passive: false });
    const observer = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", keepWheelInGraph);
    };
  }, []);
  const storyIds = useMemo(() => new Set(stories.map((story) => story.id)), [stories]);
  const nodes = useMemo(
    () =>
      stories.map((story) => {
        const title = storyDisplayTitle(story);
        return {
          id: story.id,
          name: language === "en" && title.en ? title.en : title.zh,
          score: story.score ?? 0,
        };
      }),
    [stories, language],
  );
  const links = useMemo(
    () =>
      edges
        .filter((edge) => storyIds.has(edge.source) && storyIds.has(edge.target))
        .map((edge) => ({
          source: edge.source,
          target: edge.target,
          kind: edge.kind,
        })),
    [edges, storyIds],
  );

  const selectedTitle = selected ? storyDisplayTitle(selected) : null;

  return (
    <section className="graph-panel" aria-label={heading}>
      <div className="graph-panel__head">
        <h2>{heading}</h2>
        <span>{t(`${stories.length} 个节点`, `${stories.length} nodes`)}</span>
      </div>
      <div className="graph-surface" ref={surfaceRef} style={{ height }}>
        <p className="graph-caption">{caption ?? t("拖动、缩放或点击节点查看事件。", "Drag, zoom, or select a node to explore stories.")}</p>
        {width > 0 ? (
        <ForceGraph2D
          instance={graph}
          graphData={{ nodes, links } as never}
          width={width}
          height={height}
          nodeRelSize={1}
          nodeVal={(node) => radiusFor(Number(node.score)) ** 2}
          minZoom={0.65}
          maxZoom={7}
          onEngineTick={() => {
            if (graph.current && configuredGraph.current !== graph.current) {
              configuredGraph.current = graph.current;
              graph.current.d3Force("link")?.distance(({ source, target }: {
                source: { score: number };
                target: { score: number };
              }) => radiusFor(source.score) + radiusFor(target.score) + 8);
              graph.current.d3Force("charge")?.strength(({ score }: { score: number }) => -radiusFor(score) * 1.6);
            }
          }}
          onEngineStop={() => {
            if (graph.current && fitted.current !== stories) {
              fitted.current = stories;
              graph.current.zoomToFit(220, 42);
            }
          }}
          nodeCanvasObject={(node, ctx) => {
            const n = node as { x?: number; y?: number; score?: number; name?: string };
            if (typeof n.x !== "number" || typeof n.y !== "number") return;
            const score = n.score ?? 0;
            const radius = radiusFor(score);
            const level = scoreLevel(score);
            ctx.fillStyle = palette().nodes[level];
            if (level >= 3) {
              ctx.beginPath();
              ctx.arc(n.x, n.y, radius + (level === 4 ? 8 : 4), 0, Math.PI * 2);
              ctx.globalAlpha = level === 4 ? 0.24 : 0.16;
              ctx.fill();
              ctx.globalAlpha = 1;
            }
            ctx.beginPath();
            ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
            ctx.fill();
          }}
          nodeLabel={(node) => (node as { name?: string }).name ?? ""}
          linkColor={() => palette().link}
          linkWidth={0.6}
          onNodeClick={(node) => {
            const found = stories.find((story) => story.id === (node as { id?: string }).id);
            if (found) setSelected(found);
          }}
          cooldownTicks={80}
          warmupTicks={20}
          d3AlphaDecay={0.035}
        />
        ) : null}
        {selected ? (
          <div className="graph-selection">
            <div className="graph-selection__meta">
              <span>{selected.source}</span>
              <ScoreBadge score={selected.score} />
            </div>
            <Link href={"/stories/" + encodeURIComponent(selected.id)}>
              {language === "en" && selectedTitle?.en ? selectedTitle.en : selectedTitle?.zh}
            </Link>
            <button onClick={() => setSelected(null)} type="button">{t("关闭", "Close")}</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
