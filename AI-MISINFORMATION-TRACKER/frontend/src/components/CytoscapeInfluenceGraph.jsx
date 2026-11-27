import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import cytoscape from 'cytoscape';

/**
 * CytoscapeInfluenceGraph
 * Renders the exact, clean, non-clumping Influence Network Graph matching Figure 9.6:
 * - Green node: * Investigated Claim
 * - Red nodes: High Influence Spreader
 * - Orange nodes: Medium Influence Account
 * - Purple nodes: Source Publisher
 * - Cyan/Blue nodes: Hosting Platform
 * - Labeled directed edges (SPREADS_TO, RE-AMPLIFIES, MUTATED_TO, HOSTED_ON, CITES, etc.)
 * - Spacious preset 2D coordinates so nodes never clump or overlap
 * - Bottom-left legend & bottom-right interaction instructions
 */
const CytoscapeInfluenceGraph = forwardRef(({
  elements = [],
  onNodeClick,
  selectedNodeId = null
}, ref) => {
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  useImperativeHandle(ref, () => ({
    resetZoom: () => {
      if (cyRef.current) {
        cyRef.current.elements().removeClass('highlighted dimmed');
        cyRef.current.animate({
          fit: { eles: cyRef.current.elements(), padding: 45 },
          duration: 500
        });
      }
    },
    focusNode: (nodeId) => {
      if (!cyRef.current) return;
      const cy = cyRef.current;
      const target = cy.getElementById(nodeId);
      if (target && target.length > 0) {
        cy.elements().removeClass('highlighted dimmed');
        const neighborhood = target.closedNeighborhood();
        cy.elements().difference(neighborhood).addClass('dimmed');
        neighborhood.addClass('highlighted');
        cy.animate({
          zoom: 1.5,
          center: { eles: target },
          duration: 500
        });
      }
    }
  }));

  useEffect(() => {
    if (!containerRef.current || !elements || elements.length === 0) return;

    // Check if elements have predefined positions
    const hasPositions = elements.some(el => el.position && el.position.x !== undefined);

    // Initialize Cytoscape
    const cy = cytoscape({
      container: containerRef.current,
      elements: elements,
      boxSelectionEnabled: false,
      style: [
        // Base Node Style
        {
          selector: 'node',
          style: {
            'label': 'data(label)',
            'background-color': 'data(color)',
            'width': 'data(size)',
            'height': 'data(size)',
            'color': '#f8fafc',
            'font-size': '9px',
            'font-family': 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
            'font-weight': 600,
            'text-valign': 'bottom',
            'text-margin-y': 4,
            'text-outline-width': 2,
            'text-outline-color': '#070a14',
            'border-width': 1.8,
            'border-color': 'rgba(255, 255, 255, 0.45)',
            'transition-property': 'background-color, border-color, border-width, opacity, width, height',
            'transition-duration': '0.25s'
          }
        },
        // Investigated Claim (Green with glowing double ring)
        {
          selector: 'node[type = "investigated_claim"]',
          style: {
            'shape': 'ellipse',
            'background-color': '#10b981',
            'border-width': 3.5,
            'border-color': '#6ee7b7',
            'border-style': 'solid',
            'color': '#34d399',
            'font-size': '10px',
            'font-weight': 700,
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'text-outline-width': 2.5,
            'text-outline-color': '#064e3b',
            'shadow-blur': 16,
            'shadow-color': '#10b981',
            'shadow-opacity': 0.8,
            'z-index': 99
          }
        },
        // High Influence Spreader (Red)
        {
          selector: 'node[type = "high_influence"]',
          style: {
            'background-color': '#ef4444',
            'border-color': 'rgba(254, 202, 202, 0.85)',
            'border-width': 2,
            'color': '#fca5a5',
            'font-size': '9px',
            'shadow-blur': 10,
            'shadow-color': '#ef4444',
            'shadow-opacity': 0.6,
            'z-index': 80
          }
        },
        // Medium Influence Account (Orange)
        {
          selector: 'node[type = "medium_influence"]',
          style: {
            'background-color': '#f59e0b',
            'border-color': 'rgba(254, 243, 199, 0.8)',
            'border-width': 1.8,
            'color': '#fde68a',
            'font-size': '9px',
            'z-index': 70
          }
        },
        // Source Publisher (Purple)
        {
          selector: 'node[type = "source_publisher"]',
          style: {
            'background-color': '#a855f7',
            'border-color': 'rgba(233, 213, 255, 0.8)',
            'border-width': 1.8,
            'color': '#e9d5ff',
            'font-size': '9px',
            'z-index': 70
          }
        },
        // Hosting Platform (Cyan/Blue)
        {
          selector: 'node[type = "hosting_platform"]',
          style: {
            'background-color': '#06b6d4',
            'border-color': 'rgba(207, 250, 254, 0.8)',
            'border-width': 1.8,
            'color': '#a5f3fc',
            'font-size': '9px',
            'z-index': 60
          }
        },
        // Edges
        {
          selector: 'edge',
          style: {
            'width': 1.4,
            'line-color': 'rgba(255, 255, 255, 0.28)',
            'target-arrow-color': 'rgba(255, 255, 255, 0.55)',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.65,
            'curve-style': 'bezier',
            'label': 'data(label)',
            'font-size': '7.5px',
            'font-family': 'ui-monospace, monospace',
            'font-weight': 600,
            'color': '#94a3b8',
            'text-rotation': 'autorotate',
            'text-margin-y': -5,
            'text-outline-width': 1.8,
            'text-outline-color': '#080c16',
            'opacity': 0.85
          }
        },
        // Specific Edge Color Tints
        {
          selector: 'edge[label = "SPREADS_TO"]',
          style: {
            'line-color': 'rgba(239, 68, 68, 0.45)',
            'target-arrow-color': 'rgba(239, 68, 68, 0.7)'
          }
        },
        {
          selector: 'edge[label = "AMPLIFIES"]',
          style: {
            'line-color': 'rgba(245, 158, 11, 0.45)',
            'target-arrow-color': 'rgba(245, 158, 11, 0.7)'
          }
        },
        {
          selector: 'edge[label = "MUTATED_TO"]',
          style: {
            'line-color': 'rgba(168, 85, 247, 0.45)',
            'target-arrow-color': 'rgba(168, 85, 247, 0.7)',
            'line-style': 'dashed'
          }
        },
        {
          selector: 'edge[label = "HOSTED_ON"]',
          style: {
            'line-color': 'rgba(6, 182, 212, 0.35)',
            'target-arrow-color': 'rgba(6, 182, 212, 0.65)'
          }
        },
        // Hover & Selection Highlight States
        {
          selector: '.highlighted',
          style: {
            'border-width': 3.5,
            'border-color': '#38bdf8',
            'opacity': 1.0,
            'shadow-blur': 14,
            'shadow-color': '#38bdf8',
            'shadow-opacity': 0.8,
            'z-index': 100
          }
        },
        {
          selector: 'edge.highlighted',
          style: {
            'width': 2.2,
            'line-color': '#38bdf8',
            'target-arrow-color': '#38bdf8',
            'opacity': 1.0,
            'z-index': 95
          }
        },
        {
          selector: '.dimmed',
          style: {
            'opacity': 0.2
          }
        }
      ],
      // Use preset coordinates if available (guarantees perfect, non-clumping layout),
      // otherwise use spacious cose layout with strong repulsion
      layout: hasPositions ? {
        name: 'preset',
        fit: true,
        padding: 50
      } : {
        name: 'cose',
        animate: false,
        nodeRepulsion: 120000,
        idealEdgeLength: 160,
        edgeElasticity: 0.2,
        gravity: 0.05,
        numIter: 1000,
        nodeOverlap: 60,
        padding: 50
      },
      userZoomingEnabled: true,
      userPanningEnabled: true
    });

    // Single click: Highlight node neighborhood
    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      cy.elements().removeClass('highlighted dimmed');
      const neighborhood = node.closedNeighborhood();
      cy.elements().difference(neighborhood).addClass('dimmed');
      neighborhood.addClass('highlighted');

      if (onNodeClick) {
        onNodeClick(node.data());
      }
    });

    // Tap canvas background: Reset highlights
    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        cy.elements().removeClass('highlighted dimmed');
        if (onNodeClick) {
          onNodeClick(null);
        }
      }
    });

    // Double click: Smooth zoom focus
    cy.on('dbltap', 'node', (evt) => {
      const node = evt.target;
      cy.animate({
        zoom: 1.6,
        center: { eles: node },
        duration: 400
      });
    });

    // Hover tooltip
    cy.on('mouseover', 'node', (evt) => {
      const node = evt.target;
      if (containerRef.current) containerRef.current.style.cursor = 'pointer';
      const pos = evt.renderedPosition;
      setTooltipPos({ x: pos.x, y: pos.y });
      setHoveredNode(node.data());
    });

    cy.on('mouseout', 'node', () => {
      if (containerRef.current) containerRef.current.style.cursor = 'default';
      setHoveredNode(null);
    });

    cyRef.current = cy;

    return () => {
      cy.destroy();
    };
  }, [elements, onNodeClick]);

  // Handle external selection (e.g. clicking row in Top Influential Sources)
  useEffect(() => {
    if (!cyRef.current || !selectedNodeId) return;
    const cy = cyRef.current;
    const target = cy.getElementById(selectedNodeId);
    if (target && target.length > 0) {
      cy.elements().removeClass('highlighted dimmed');
      const neighborhood = target.closedNeighborhood();
      cy.elements().difference(neighborhood).addClass('dimmed');
      neighborhood.addClass('highlighted');
      cy.animate({
        zoom: 1.5,
        center: { eles: target },
        duration: 450
      });
    }
  }, [selectedNodeId]);

  return (
    <div className="relative w-full h-[520px] rounded-2xl overflow-hidden bg-[#080b12] border border-white/5 shadow-inner">
      
      {/* Cytoscape Canvas */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Floating Node Tooltip on Hover */}
      {hoveredNode && (
        <div 
          className="absolute z-30 pointer-events-none transform -translate-x-1/2 -translate-y-full mb-2 bg-[#0e1424]/95 border border-white/15 px-3 py-2 rounded-xl text-xs text-white shadow-xl backdrop-blur-md max-w-xs"
          style={{ left: `${tooltipPos.x}px`, top: `${tooltipPos.y - 12}px` }}
        >
          <div className="font-bold text-white flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: hoveredNode.color }}></span>
            <span>{hoveredNode.label}</span>
          </div>
          <div className="text-[10px] text-gray-400 font-mono mt-0.5">
            Type: <span className="uppercase text-cyan-300">{hoveredNode.type}</span> | Influence: <span className="text-amber-400 font-bold">{hoveredNode.influence_score ?? hoveredNode.pagerank}</span>
          </div>
          {hoveredNode.details && hoveredNode.details !== hoveredNode.label && (
            <p className="text-[11px] text-gray-300 mt-1 leading-tight line-clamp-2">
              "{hoveredNode.details}"
            </p>
          )}
        </div>
      )}

      {/* Legend at Bottom-Left (Exact Figure 9.6 layout) */}
      <div className="absolute bottom-4 left-4 z-10 flex flex-col space-y-1.5 bg-[#090d16]/85 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/10 text-[11px] font-sans shadow-lg select-none">
        <div className="flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] ring-2 ring-[#34d399]/50"></span>
          <span className="text-gray-200 font-medium">* Investigated Claim</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]"></span>
          <span className="text-gray-300">High Influence Spreader</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]"></span>
          <span className="text-gray-300">Medium Influence Account</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#a855f7]"></span>
          <span className="text-gray-300">Source Publisher</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#06b6d4]"></span>
          <span className="text-gray-300">Hosting Platform</span>
        </div>
      </div>

      {/* Interaction Hints at Bottom-Right (Exact Figure 9.6 text) */}
      <div className="absolute bottom-4 right-4 z-10 flex flex-col items-end space-y-0.5 text-[11px] text-gray-400 font-sans pointer-events-none select-none text-right bg-[#090d16]/75 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/5">
        <div>Scroll to zoom · Drag to pan</div>
        <div>Hover for details · Dbl-click to focus</div>
      </div>

      {/* Zoom Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center space-x-1.5 bg-black/60 backdrop-blur-md p-1 rounded-xl border border-white/10">
        <button
          onClick={() => cyRef.current && cyRef.current.zoom(cyRef.current.zoom() * 1.25)}
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/15 text-white text-xs font-bold transition cursor-pointer"
          title="Zoom In"
        >
          +
        </button>
        <button
          onClick={() => cyRef.current && cyRef.current.zoom(cyRef.current.zoom() * 0.8)}
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/15 text-white text-xs font-bold transition cursor-pointer"
          title="Zoom Out"
        >
          −
        </button>
      </div>

    </div>
  );
});

CytoscapeInfluenceGraph.displayName = 'CytoscapeInfluenceGraph';

export default CytoscapeInfluenceGraph;
