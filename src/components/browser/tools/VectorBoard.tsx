import React, { useState, useRef } from 'react';
import { BrowserTab } from '../../../types';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useBrowser } from '../../../context/BrowserContext';
import { useDocuments } from '../../../context/DocumentContext';
import { cursorSpotlightProps } from '../../../hooks/useCursorGlow';
import {
  Share2,
  Plus,
  Trash2,
  RotateCcw,
  FileDown,
  Check,
  Link as LinkIcon
} from 'lucide-react';

interface VectorBoardProps {
  tab: BrowserTab;
}

export type VectorBadge = 'API' | 'DB' | 'AI' | 'SVC' | 'GW' | 'UI' | 'RTC';

export interface VectorNode {
  id: string;
  x: number;
  y: number;
  title: string;
  subtitle: string;
  badge: VectorBadge;
  status: 'ACTIVE' | 'IDLE' | 'SYNCING';
}

export interface VectorEdge {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
}

const DEFAULT_WHITE_COLLARS_NODES: VectorNode[] = [
  {
    id: 'node-rail',
    x: 60,
    y: 80,
    title: 'DISCORD RAIL',
    subtitle: 'Space Router & Voice Switcher',
    badge: 'UI',
    status: 'ACTIVE'
  },
  {
    id: 'node-sidebar',
    x: 60,
    y: 220,
    title: 'NOTION SIDEBAR',
    subtitle: 'Page Tree & Ingestion Dropzone',
    badge: 'UI',
    status: 'ACTIVE'
  },
  {
    id: 'node-audio-pod',
    x: 60,
    y: 360,
    title: 'HARDWARE AUDIO POD',
    subtitle: '48kHz GainNode & Dynamics Limiter',
    badge: 'RTC',
    status: 'ACTIVE'
  },
  {
    id: 'node-rag',
    x: 360,
    y: 80,
    title: 'LOCAL RAG ENGINE',
    subtitle: '<1ms In-Memory Inverted Index',
    badge: 'DB',
    status: 'ACTIVE'
  },
  {
    id: 'node-copilot',
    x: 360,
    y: 220,
    title: 'WHITTY AI',
    subtitle: 'Project-Aware Gemini REST Engine',
    badge: 'AI',
    status: 'ACTIVE'
  },
  {
    id: 'node-webrtc',
    x: 360,
    y: 360,
    title: 'WEBRTC STUDIO STAGE',
    subtitle: '510 kbps Stereo Opus Mesh',
    badge: 'SVC',
    status: 'ACTIVE'
  },
  {
    id: 'node-electron',
    x: 660,
    y: 220,
    title: 'ELECTRON RUNTIME',
    subtitle: 'Windows Native Frameless OS',
    badge: 'GW',
    status: 'ACTIVE'
  }
];

const DEFAULT_WHITE_COLLARS_EDGES: VectorEdge[] = [
  { id: 'edge-1', fromId: 'node-rail', toId: 'node-rag', label: 'Space Context' },
  { id: 'edge-2', fromId: 'node-sidebar', toId: 'node-rag', label: 'Raw Token Ingestion' },
  { id: 'edge-3', fromId: 'node-rag', toId: 'node-copilot', label: 'Sub-ms Embeddings' },
  { id: 'edge-4', fromId: 'node-audio-pod', toId: 'node-webrtc', label: 'Opus 48kHz Stream' },
  { id: 'edge-5', fromId: 'node-copilot', toId: 'node-electron', label: 'IPC Bridge' },
  { id: 'edge-6', fromId: 'node-webrtc', toId: 'node-electron', label: 'Hardware Display' }
];

export const VectorBoard: React.FC<VectorBoardProps> = ({ tab }) => {
  const { activeSpace, activeMember } = useWorkspace();
  const { updateTab } = useBrowser();
  const { createDocument, setActiveDocumentId } = useDocuments();

  const [nodes, setNodes] = useState<VectorNode[]>(() => tab.data?.nodes || DEFAULT_WHITE_COLLARS_NODES);
  const [edges, setEdges] = useState<VectorEdge[]>(() => tab.data?.edges || DEFAULT_WHITE_COLLARS_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState<boolean>(false);
  const [showAddMenu, setShowAddMenu] = useState<boolean>(false);
  const [indexedFeedback, setIndexedFeedback] = useState<string | null>(null);

  // Dragging & cursor tracking state
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const boardRef = useRef<HTMLDivElement>(null);

  // Sync to tab data
  const persistState = (newNodes: VectorNode[], newEdges: VectorEdge[]) => {
    updateTab(tab.id, { data: { nodes: newNodes, edges: newEdges } });
  };

  const handleMouseDown = (node: VectorNode, e: React.MouseEvent) => {
    e.stopPropagation();
    if (connectMode) {
      if (!connectSourceId) {
        setConnectSourceId(node.id);
      } else if (connectSourceId !== node.id) {
        // Create new edge
        const newEdge: VectorEdge = {
          id: `edge-${Date.now()}`,
          fromId: connectSourceId,
          toId: node.id,
          label: 'Data Link'
        };
        const updatedEdges = [...edges, newEdge];
        setEdges(updatedEdges);
        persistState(nodes, updatedEdges);
        setConnectSourceId(null);
        setConnectMode(false);
      }
      return;
    }

    setSelectedNodeId(node.id);
    setDraggingNodeId(node.id);

    if (boardRef.current) {
      const rect = boardRef.current.getBoundingClientRect();
      dragOffsetRef.current = {
        x: (e.clientX - rect.left) - node.x,
        y: (e.clientY - rect.top) - node.y
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const pointerX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const pointerY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    setCursorCoords({ x: pointerX, y: pointerY });

    if (!draggingNodeId) return;
    const newX = Math.max(10, Math.min(rect.width - 220, pointerX - dragOffsetRef.current.x));
    const newY = Math.max(10, Math.min(rect.height - 100, pointerY - dragOffsetRef.current.y));

    setNodes(prev => prev.map(n => n.id === draggingNodeId ? { ...n, x: newX, y: newY } : n));
  };

  const handleMouseUp = () => {
    if (draggingNodeId) {
      setDraggingNodeId(null);
      persistState(nodes, edges);
    }
  };

  const handleAddNode = (badge: VectorBadge) => {
    const newNode: VectorNode = {
      id: `node-${Date.now()}`,
      x: 200 + (nodes.length % 5) * 40,
      y: 120 + (nodes.length % 5) * 30,
      title: `NEW ${badge} COMPONENT`,
      subtitle: 'Configured Node Service',
      badge,
      status: 'ACTIVE'
    };
    const updated = [...nodes, newNode];
    setNodes(updated);
    setSelectedNodeId(newNode.id);
    setShowAddMenu(false);
    persistState(updated, edges);
  };

  const handleDeleteSelected = () => {
    if (!selectedNodeId) return;
    const updatedNodes = nodes.filter(n => n.id !== selectedNodeId);
    const updatedEdges = edges.filter(e => e.fromId !== selectedNodeId && e.toId !== selectedNodeId);
    setNodes(updatedNodes);
    setEdges(updatedEdges);
    setSelectedNodeId(null);
    persistState(updatedNodes, updatedEdges);
  };

  const handleResetTopology = () => {
    setNodes(DEFAULT_WHITE_COLLARS_NODES);
    setEdges(DEFAULT_WHITE_COLLARS_EDGES);
    setSelectedNodeId(null);
    setConnectSourceId(null);
    setConnectMode(false);
    persistState(DEFAULT_WHITE_COLLARS_NODES, DEFAULT_WHITE_COLLARS_EDGES);
  };

  const handleExportSpec = () => {
    const title = `ARCHITECTURE_SPEC_${activeSpace.name.toUpperCase().replace(/[^A-Z0-9_]/g, '_')}`;
    const now = new Date().toISOString();
    
    let content = `# Architecture Topology Spec: ${activeSpace.name}\n\n` +
      `- Designed By: \`${activeMember.name}\`\n` +
      `- Space: \`${activeSpace.name}\`\n` +
      `- Node Count: \`${nodes.length}\`\n` +
      `- Edge Count: \`${edges.length}\`\n` +
      `- Timestamp: \`${now}\`\n\n` +
      `## System Architecture Graph\n\n` +
      `\`\`\`mermaid\ngraph LR\n`;

    // Mermaid Nodes
    nodes.forEach(n => {
      content += `  ${n.id}["[${n.badge}] ${n.title}\\n(${n.subtitle})"]\n`;
    });

    // Mermaid Edges
    edges.forEach(e => {
      content += `  ${e.fromId} -->|${e.label || 'connects'}| ${e.toId}\n`;
    });

    content += `\`\`\`\n\n## Component Directory\n\n`;

    nodes.forEach(n => {
      content += `### [${n.badge}] ${n.title}\n` +
        `- **Role / Subtitle**: ${n.subtitle}\n` +
        `- **Status**: \`${n.status}\`\n` +
        `- **Coordinates**: \`(${Math.round(n.x)}, ${Math.round(n.y)})\`\n\n`;
    });

    content += `---\n*Exported directly from Vector Architecture Board and indexed into local RAG.*`;

    const doc = createDocument(activeSpace.id, title, content, 'md');
    if (doc) {
      setActiveDocumentId(doc.id);
      setIndexedFeedback(`EXPORTED // ${doc.title}`);
      setTimeout(() => setIndexedFeedback(null), 2500);
    }
  };

  // Node Center Calculator for Connectors
  const getNodeCenter = (id: string) => {
    const node = nodes.find(n => n.id === id);
    if (!node) return { x: 0, y: 0 };
    return {
      x: node.x + 105, // half of 210 width
      y: node.y + 36   // half of 72 height
    };
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#050507] text-[#FFFFFF] select-none overflow-hidden">
      {/* 1. Header Toolbar */}
      <div className="min-h-11 bg-[#0A0A0D] border-b border-[#222229] px-3 py-1.5 flex items-center justify-between gap-3 flex-wrap shrink-0">
        <div className="flex items-center gap-2.5">
          <Share2 size={15} className="text-[#FF5A1F]" />
          <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] uppercase">
            VECTOR ARCHITECTURE
          </span>
          {cursorCoords && (
            <span className="hidden sm:inline text-[10px] font-mono text-[#7A7A86] bg-[#101014] px-2 py-0.5 rounded-md border border-[#222229]">
              {Math.round(cursorCoords.x)}, {Math.round(cursorCoords.y)}
            </span>
          )}
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {/* Add Node Menu */}
          <div className="relative">
            <button
              onClick={() => setShowAddMenu(!showAddMenu)}
              className="px-2.5 py-1.5 bg-[#101014] hover:bg-[#1E1E25] text-[#FFFFFF] border border-[#222229] hover:border-[#34343F] rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors interactive-press"
            >
              <Plus size={12} />
              <span>ADD NODE</span>
            </button>

            {showAddMenu && (
              <div className="absolute top-10 left-0 z-50 w-44 bg-[#0E0E12] border border-[#222229] rounded-xl shadow-2xl p-1.5 text-xs space-y-0.5 animate-fade-in">
                <div className="px-2 py-1 text-[10px] text-[#7A7A86] border-b border-[#222229] uppercase font-bold">
                  Component Type
                </div>
                {(['SVC', 'API', 'DB', 'AI', 'GW', 'UI', 'RTC'] as VectorBadge[]).map(badge => (
                  <button
                    key={badge}
                    onClick={() => handleAddNode(badge)}
                    className="w-full px-2 py-1.5 rounded-lg text-left text-[#B4B4BE] hover:text-[#FFFFFF] hover:bg-[#1E1E25] flex items-center justify-between transition-colors"
                  >
                    <span>{badge} Node</span>
                    <span className="text-[9px] font-mono bg-[#101014] px-1.5 py-0.5 rounded border border-[#222229] text-[#FFFFFF] font-bold">{badge}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Connect Mode Toggle */}
          <button
            onClick={() => {
              setConnectMode(!connectMode);
              setConnectSourceId(null);
            }}
            className={`px-2.5 py-1.5 text-xs rounded-lg border flex items-center gap-1.5 transition-colors interactive-press ${
              connectMode
                ? 'bg-[#FF5A1F] text-[#050507] border-[#FF5A1F] font-bold shadow-[0_0_12px_rgba(255,90,31,0.28)]'
                : 'bg-[#101014] hover:bg-[#1E1E25] text-[#A1A1AA] hover:text-[#FFFFFF] border-[#222229]'
            }`}
          >
            <LinkIcon size={12} />
            <span>{connectMode ? (connectSourceId ? 'SELECT TARGET' : 'SELECT SOURCE') : 'CONNECT'}</span>
          </button>

          {/* Delete Selected Node */}
          {selectedNodeId && (
            <button
              onClick={handleDeleteSelected}
              className="px-2.5 py-1.5 bg-[#16161B] hover:bg-[#26262F] text-[#FFFFFF] border border-[#34343F] rounded-lg text-xs flex items-center gap-1 transition-colors interactive-press"
            >
              <Trash2 size={11} />
              <span>DELETE</span>
            </button>
          )}

          {/* Reset Topology */}
          <button
            onClick={handleResetTopology}
            title="Reset to default White Collars topology"
            className="p-1.5 rounded-lg text-[#8A8A96] hover:text-[#FFFFFF] bg-[#101014] border border-[#222229] hover:border-[#34343F] transition-colors interactive-press"
          >
            <RotateCcw size={13} />
          </button>

          {/* EXPORT SPEC TO SPACE */}
          <button
            onClick={handleExportSpec}
            title="Export architecture graph to Space Docs and trigger RAG indexing"
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border flex items-center gap-1.5 transition-all interactive-press ${
              indexedFeedback
                ? 'bg-[#FF5A1F] text-[#050507] border-[#FF5A1F] font-bold'
                : 'bg-[#101014] hover:bg-[#1E1E25] text-[#FFFFFF] border-[#222229] hover:border-[#FF5A1F]/40'
            }`}
          >
            {indexedFeedback ? (
              <>
                <Check size={11} className="text-[#050507]" />
                <span>{indexedFeedback}</span>
              </>
            ) : (
              <>
                <FileDown size={11} />
                <span>EXPORT SPEC</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. Interactive SVG & HTML Canvas */}
      <div
        ref={boardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          handleMouseUp();
          setCursorCoords(null);
        }}
        onMouseUp={handleMouseUp}
        onClick={() => {
          setSelectedNodeId(null);
          setShowAddMenu(false);
        }}
        className="flex-1 relative bg-[#050507] overflow-hidden cursor-crosshair"
      >
        {/* Architectural Background Grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage: 'radial-gradient(#222229 1px, transparent 1px)',
            backgroundSize: '24px 24px'
          }}
        />

        {/* SVG Connectors Layer */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="10"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#FF5A1F" />
            </marker>
          </defs>

          {edges.map(edge => {
            const from = getNodeCenter(edge.fromId);
            const to = getNodeCenter(edge.toId);
            const midX = (from.x + to.x) / 2;
            const midY = (from.y + to.y) / 2;

            return (
              <g key={edge.id}>
                {/* Connector Path */}
                <path
                  d={`M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`}
                  fill="none"
                  stroke="#3C3C48"
                  strokeWidth="1.5"
                  markerEnd="url(#arrow)"
                />
                {/* Edge Label Badge */}
                {edge.label && (
                  <text
                    x={midX}
                    y={midY - 6}
                    fill="#9A9AB0"
                    fontSize="10"
                    fontFamily="monospace"
                    textAnchor="middle"
                    className="select-none"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Live Cursor Preview Connector when linking */}
          {connectMode && connectSourceId && cursorCoords && (() => {
            const from = getNodeCenter(connectSourceId);
            const midX = (from.x + cursorCoords.x) / 2;
            return (
              <path
                d={`M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${cursorCoords.y}, ${cursorCoords.x} ${cursorCoords.y}`}
                fill="none"
                stroke="#FF5A1F"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                markerEnd="url(#arrow)"
              />
            );
          })()}
        </svg>

        {/* Render Draggable Nodes */}
        {nodes.map(node => {
          const isSelected = selectedNodeId === node.id;
          const isConnectSource = connectSourceId === node.id;

          return (
            <div
              key={node.id}
              style={{
                transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
                width: 210,
                height: 76
              }}
              onMouseDown={e => handleMouseDown(node, e)}
              {...cursorSpotlightProps}
              className={`absolute top-0 left-0 cursor-spotlight bg-[#0A0A0D] border rounded-xl p-3 flex flex-col justify-between cursor-move shadow-lg transition-colors ${
                isConnectSource
                  ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F] bg-[#16161B]'
                  : isSelected
                  ? 'border-[#FF5A1F] ring-1 ring-[#FF5A1F]/60'
                  : 'border-[#222229] hover:border-[#3C3C48] hover:bg-[#16161B]'
              }`}
            >
              {/* Header: Badge & Status */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="bg-[#101014] border border-[#222229] px-1.5 py-0.5 rounded font-mono text-[#FFFFFF] font-bold">
                  {node.badge}
                </span>
                <span className="text-[#8A8A96] text-[9px] flex items-center gap-1.5 font-mono font-bold">
                  <span className="w-1.5 h-1.5 bg-[#FF5A1F] rounded-full inline-block" />
                  <span>{node.status}</span>
                </span>
              </div>

              {/* Title & Subtitle */}
              <div className="my-0.5">
                <div className="text-xs font-bold text-[#FFFFFF] truncate tracking-wide">
                  {node.title}
                </div>
                <div className="text-[11px] text-[#8A8A96] truncate">
                  {node.subtitle}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
