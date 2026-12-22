"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { storyDisplayTitle } from "../lib/story-title";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import type { ForceGraphMethods, ForceGraphProps, NodeObject } from "react-force-graph-2d";
import type { GraphEdge, Story } from "../lib/types";
import { useLocale } from "./LocaleProvider";
import { ScoreBadge } from "./ScoreBadge";

type GraphNode = {
  id: string;
  name: string;
  level: number;
  radius: number;
  outerRadius: number;
  neighbors: NodeObject<GraphNode>[];
};

// Resolve positions after D3 applies the pointer's fixed coordinates, before painting.
function separateNodes(nodes: NodeObject<GraphNode>[]) {
  const ordered = nodes.slice() as (NodeObject<GraphNode> & { x: number; y: number })[];
  // Sweep from left to right. A displacement can push another neighbor out of place.
  for (let pass = 0; pass < 40; pass++) {
    ordered.sort((a, b) => (a.x - a.outerRadius) - (b.x - b.outerRadius));
    let moved = false;
    for (let i = 0; i < ordered.length; i++) {
      const a = ordered[i];
      for (let j = i + 1; j < ordered.length; j++) {
        const b = ordered[j];
        const spacing = a.outerRadius + b.outerRadius + 14;
        const dx = b.x - a.x;
        if (dx >= spacing) break;
        const dy = b.y - a.y;
        const squared = dx * dx + dy * dy;
        if (squared >= (spacing - 0.5) ** 2) continue;
        const distance = Math.sqrt(squared);
        const angle = Math.atan2(dy, dx);
        const shiftX = (spacing - distance) * Math.cos(angle);
        const shiftY = (spacing - distance) * Math.sin(angle);
        const share = a.fx != null ? 0 : b.fx != null ? 1 : 0.5;
        a.x -= shiftX * share;
        a.y -= shiftY * share;
        b.x += shiftX * (1 - share);
        b.y += shiftY * (1 - share);
        moved = true;
      }
    }
    if (!moved) break;
  }
  // Keep the shortest connections in the overview. All links still drive the layout.
  for (const node of ordered) {
    const distance = (other: NodeObject<GraphNode>) =>
      (node.x - other.x!) ** 2 + (node.y - other.y!) ** 2;
    node.neighbors.sort((a, b) => distance(a) - distance(b));
  }
}

const ForceGraph2D = dynamic(async () => {
  const [{ default: Graph }, { forceX, forceY }] = await Promise.all([
    import("react-force-graph-2d"),
    import("d3-force-3d"),
  ]);
  return function GraphCanvas({ instance, ...props }: ForceGraphProps & {
    instance: MutableRefObject<ForceGraphMethods | undefined>;
  }) {
    useLayoutEffect(() => {
      const graph = instance.current!;
      graph.d3Force("link")?.distance(({ source, target }: { source: GraphNode; target: GraphNode }) =>
        source.outerRadius + target.outerRadius + 42);
      graph.d3Force("charge")?.strength((node: GraphNode) => -10 - node.radius * 1.4);
      // Keep isolated stories inside the wide canvas without crowding the center.
      graph.d3Force("x", forceX().strength(0.02));
      graph.d3Force("y", forceY().strength(0.08));
    }, [instance]);
    return <Graph {...props} ref={instance} />;
  };
}, { ssr: false });

function radiusFor(score: number) {
  return 3 + 0.17 * score ** 2 + 3 * Math.max(0, score - 7);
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
  const [hovered, setHovered] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const graph = useRef<ForceGraphMethods | undefined>(undefined);
  const fitted = useRef<Story[] | null>(null);
  const [palette, setPalette] = useState<GraphPalette | null>(null);

  useEffect(() => {
    const element = surfaceRef.current;
    if (!element) return;
    // D3 leaves a wheel event uncancelled when the zoom is already at its limit.
    const keepWheelInGraph = (event: WheelEvent) => event.preventDefault();
    element.addEventListener("wheel", keepWheelInGraph, { passive: false });
    const updatePalette = () => setPalette(readGraphPalette(element));
    const themeObserver = new MutationObserver(updatePalette);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const observer = new ResizeObserver((entries) => {
      updatePalette();
      setWidth(entries[0].contentRect.width);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      themeObserver.disconnect();
      element.removeEventListener("wheel", keepWheelInGraph);
    };
  }, []);
  const graphData = useMemo(() => {
    const nodes = stories.map((story): GraphNode => {
      const title = storyDisplayTitle(story);
      const score = story.score ?? 0;
      const level = scoreLevel(score);
      const radius = radiusFor(score);
      return {
        id: story.id,
        name: language === "en" && title.en ? title.en : title.zh,
        level,
        radius,
        outerRadius: radius + (level === 4 ? 7 : level === 3 ? 3 : 0),
        neighbors: [],
      };
    });
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const links = [];
    for (const edge of edges) {
      const source = byId.get(edge.source);
      const target = byId.get(edge.target);
      if (!source || !target) continue;
      source.neighbors.push(target);
      target.neighbors.push(source);
      links.push({ source, target });
    }
    return { nodes, links };
  }, [stories, language, edges]);

  const selectedTitle = selected ? storyDisplayTitle(selected) : null;
  const focus = graphData.nodes.find((node) => node.id === (hovered ?? selected?.id));

  return (
    <section className="graph-panel" aria-label={heading}>
      <div className="graph-panel__head">
        <h2>{heading}</h2>
        <span>{t(`${stories.length} 个节点`, `${stories.length} nodes`)}</span>
      </div>
      <div className="graph-surface" ref={surfaceRef} style={{ height }}>
        <p className="graph-caption">{caption ?? t("拖动、缩放或点击节点查看事件。", "Drag, zoom, or select a node to explore stories.")}</p>
        {width > 0 && palette ? (
        <ForceGraph2D
          instance={graph}
          graphData={graphData}
          width={width}
          height={height}
          nodeRelSize={1}
          nodeVal={(node) => Math.max(9, node.outerRadius) ** 2}
          minZoom={0.65}
          maxZoom={7}
          onEngineTick={() => separateNodes(graphData.nodes)}
          onEngineStop={() => {
            if (graph.current && fitted.current !== stories) {
              fitted.current = stories;
              graph.current.zoomToFit(220, 42);
            }
          }}
          nodeCanvasObject={(node, ctx) => {
            const { x, y, level, radius, outerRadius } = node;
            if (typeof x !== "number" || typeof y !== "number") return;
            const opacity = focus && focus !== node && !focus.neighbors.includes(node as GraphNode) ? 0.22 : 1;
            ctx.fillStyle = palette.nodes[level];
            if (level >= 3) {
              ctx.beginPath();
              ctx.arc(x, y, outerRadius, 0, Math.PI * 2);
              ctx.globalAlpha = opacity * (level === 4 ? 0.24 : 0.16);
              ctx.fill();
            }
            ctx.globalAlpha = opacity;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }}
          nodeLabel="name"
          onNodeHover={(node) => setHovered(node ? String(node.id) : null)}
          linkVisibility={({ source, target }) => {
            if (focus) return source === focus || target === focus;
            const a = source as GraphNode;
            const b = target as GraphNode;
            return a.neighbors[0] === b || a.neighbors[1] === b ||
              b.neighbors[0] === a || b.neighbors[1] === a;
          }}
          linkColor={() => focus ? palette.nodes[1] : palette.link}
          linkWidth={focus ? 1.4 : 1}
          onBackgroundClick={() => setSelected(null)}
          onNodeClick={(node) => {
            const found = stories.find((story) => story.id === node.id);
            if (found) setSelected(found);
          }}
          cooldownTicks={45}
          warmupTicks={50}
          d3AlphaDecay={0.06}
        />
        ) : null}
      </div>
      {selected ? (
        <div className="graph-selection">
          <div className="graph-selection__meta">
            <span>{selected.source}</span>
            <ScoreBadge score={selected.score} />
            <button onClick={() => setSelected(null)} type="button">{t("关闭", "Close")}</button>
          </div>
          <Link href={"/stories/" + encodeURIComponent(selected.id)}>
            {language === "en" && selectedTitle?.en ? selectedTitle.en : selectedTitle?.zh}
          </Link>
        </div>
      ) : null}
    </section>
  );
}
