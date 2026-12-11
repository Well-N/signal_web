"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { storyDisplayTitle } from "../lib/story-title";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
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
  return score >= 8 ? 9 + (score - 8) * 1.8 : 2.8 + Math.max(0, score) * 0.38;
}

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
  const graphPalette = useRef({ accent: "", ink: "", link: "" });
  const paletteTheme = useRef<string | undefined>(undefined);
  useEffect(() => {
    const element = surfaceRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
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
              graph.current.d3Force("link")?.distance(24);
              graph.current.d3Force("charge")?.strength(-16);
            }
          }}
          onEngineStop={() => {
            if (graph.current && fitted.current !== stories) {
              fitted.current = stories;
              graph.current.zoomToFit(220, 42);
            }
          }}
          onRenderFramePre={() => {
            const theme = document.documentElement.dataset.theme ?? "light";
            if (paletteTheme.current === theme) return;
            paletteTheme.current = theme;
            if (surfaceRef.current) graphPalette.current = {
              accent: token("--graph-important", surfaceRef.current),
              ink: token("--graph-node-soft", surfaceRef.current),
              link: token("--graph-link", surfaceRef.current),
            };
          }}
          nodeCanvasObject={(node, ctx) => {
            const n = node as { x?: number; y?: number; score?: number; name?: string };
            if (typeof n.x !== "number" || typeof n.y !== "number") return;
            const score = n.score ?? 0;
            const radius = radiusFor(score);
            const important = score >= 8;
            ctx.fillStyle = important ? graphPalette.current.accent : graphPalette.current.ink;
            if (important) {
              ctx.beginPath();
              ctx.arc(n.x, n.y, radius + 5, 0, Math.PI * 2);
              ctx.globalAlpha = 0.24;
              ctx.fill();
              ctx.globalAlpha = 1;
            }
            ctx.beginPath();
            ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
            ctx.fill();
          }}
          nodeLabel={(node) => (node as { name?: string }).name ?? ""}
          linkColor={() => graphPalette.current.link}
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
