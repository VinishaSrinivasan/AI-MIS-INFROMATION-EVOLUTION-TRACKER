import React, { useEffect, useRef, useState, useCallback } from 'react';
import cytoscape from 'cytoscape';
import {
  HiZoomIn,
  HiZoomOut,
  HiArrowsExpand,
  HiFilter,
  HiSearch,
  HiSparkles,
  HiEye,
  HiX
} from 'react-icons/hi';

const ClusterGraph = ({ elements = [], clusters = [], selectedClusterId = null, onSelectNode = null }) => {
  const containerRef = useRef(null);
  const cyRef = useRef(null);

  const [activeLayout, setActiveLayout] = useState('cose');
  const [filterCluster, setFilterCluster] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredNode, setHoveredNode] = useState(null);

  // Initialize Cytoscape
  useEffect(() => {
    if (!containerRef.current || !elements || elements.length === 0) return;

    // Filter elements if user selected a single cluster
    let displayedElements = elements;
    if (filterCluster !== 'all') {
      displayedElements = elements.filter(el => {
        if (el.data.id === filterCluster) return true;
        if (el.data.cluster_id === filterCluster) return true;
        if (el.data.source === filterCluster || el.data.target === filterCluster) return true;
        return false;
      });
    }

    const cy = cytoscape({
      container: containerRef.current,
      elements: displayedElements,
      style: [
        // Base Node Style
        {
          selector: 'node',
          style: {
            'label': 'data(label)',
            'background-color': 'data(color)',
            'width': 'data(size)',
            'height': 'data(size)',
            'color': '#f3f4f6',
            'font-size': '10px',
            'font-family': 'ui-monospace, monospace',
            'text-valign': 'bottom',
            'text-margin-y': 6,
            'text-outline-width': 2,
            'text-outline-color': '#080c18',
            'border-width': 2,
            'border-color': 'rgba(255, 255, 255, 0.3)',
            'transition-property': 'background-color, border-color, border-width, opacity',
            'transition-duration': '0.25s'
          }
        },
        // Cluster Hub Nodes (Bigger, Hexagon / Star)
        {
          selector: 'node[type = "cluster"]',
          style: {
            'shape': 'hexagon',
            'font-size': '11px',
            'font-weight': 'bold',
            'border-width': 3,
            'border-color': '#ffffff',
            'text-outline-width': 3,
            'text-outline-color': '#060913',
            'shadow-blur': 12,
            'shadow-color': 'data(color)',
            'shadow-opacity': 0.85
          }
        },
        // Claim Member Nodes
        {
          selector: 'node[type = "claim"]',
          style: {
            'shape': 'ellipse',
            'border-width': 1.5,
            'border-color': 'rgba(255, 255, 255, 0.4)',
            'opacity': 0.95
          }
        },
        // Membership Edge Style
        {
          selector: 'edge[type = "membership"]',
          style: {
            'width': 2,
            'line-color': 'data(color)',
            'line-opacity': 0.55,
            'curve-style': 'bezier',
            'target-arrow-shape': 'triangle',
            'target-arrow-color': 'data(color)',
            'arrow-scale': 0.7
          }
        },
        // Cross-Narrative Edge Style (Dashed)
        {
          selector: 'edge[type = "cross_narrative"]',
          style: {
            'width': 2.5,
            'line-style': 'dashed',
            'line-dash-pattern': [6, 4],
            'line-color': 'rgba(192, 132, 252, 0.7)',
            'curve-style': 'unbundled-bezier',
            'label': 'data(label)',
            'font-size': '9px',
            'color': '#c084fc',
            'text-rotation': 'autorotate',
            'text-margin-y': -6
          }
        },
        // Selected / Highlighted State
        {
          selector: ':selected',
          style: {
            'border-width': 4,
            'border-color': '#ffffff',
            'shadow-blur': 25,
            'shadow-color': '#38bdf8',
            'shadow-opacity': 1
          }
        },
        // Dimmed State
        {
          selector: '.dimmed',
          style: {
            'opacity': 0.15,
            'line-opacity': 0.1
          }
        },
        // Focused State
        {
          selector: '.focused',
          style: {
            'opacity': 1,
            'shadow-blur': 20,
            'shadow-color': 'data(color)',
            'shadow-opacity': 1
          }
        }
      ],
      layout: getLayoutConfig(activeLayout),
      userZoomingEnabled: true,
      userPanningEnabled: true,
      minZoom: 0.2,
      maxZoom: 3.5
    });

    // Node Click Listener
    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      const data = node.data();
      setHoveredNode(data);
      if (onSelectNode) {
        onSelectNode(data);
      }
      highlightCluster(cy, data.cluster_id || data.id);
    });

    // Background Click Listener (Reset Highlights)
    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        cy.elements().removeClass('dimmed focused');
        setHoveredNode(null);
      }
    });

    // Mouseover / Mouseout
    cy.on('mouseover', 'node', (evt) => {
      const node = evt.target;
      setHoveredNode(node.data());
    });

    cyRef.current = cy;

    return () => {
      cy.destroy();
    };
  }, [elements, filterCluster, activeLayout, onSelectNode]);

  // Highlight specific cluster in Cytoscape
  const highlightCluster = (cy, clusterId) => {
    if (!cy || !clusterId) return;
    cy.batch(() => {
      cy.elements().addClass('dimmed').removeClass('focused');
      // Highlight cluster hub
      const clusterNode = cy.$(`node[id = "${clusterId}"]`);
      clusterNode.removeClass('dimmed').addClass('focused');
      // Highlight member claims
      const memberNodes = cy.$(`node[cluster_id = "${clusterId}"]`);
      memberNodes.removeClass('dimmed').addClass('focused');
      // Highlight connecting edges
      const memberEdges = cy.$(`edge[source = "${clusterId}"], edge[target = "${clusterId}"]`);
      memberEdges.removeClass('dimmed').addClass('focused');
    });
  };

  // Sync external selectedClusterId prop
  useEffect(() => {
    if (selectedClusterId && cyRef.current) {
      highlightCluster(cyRef.current, selectedClusterId);
      const targetNode = cyRef.current.$(`node[id = "${selectedClusterId}"]`);
      if (targetNode.length > 0) {
        cyRef.current.animate({
          center: { eles: targetNode },
          zoom: 1.1,
          duration: 500
        });
      }
    }
  }, [selectedClusterId]);

  // Layout configs
  function getLayoutConfig(name) {
    if (name === 'concentric') {
      return {
        name: 'concentric',
        concentric: (node) => (node.data('type') === 'cluster' ? 2 : 1),
        levelWidth: () => 1,
        padding: 40,
        animate: true,
        animationDuration: 600
      };
    }
    if (name === 'circle') {
      return {
        name: 'circle',
        padding: 40,
        animate: true,
        animationDuration: 600
      };
    }
    if (name === 'breadthfirst') {
      return {
        name: 'breadthfirst',
        roots: 'node[type = "cluster"]',
        padding: 40,
        animate: true,
        animationDuration: 600
      };
    }
    // Default: 'cose' physics
    return {
      name: 'cose',
      animate: true,
      animationDuration: 600,
      nodeRepulsion: 5500,
      idealEdgeLength: 110,
      gravity: 0.22,
      numIter: 400,
      padding: 40
    };
  }

  // Search node
  const handleSearchNode = (e) => {
    e.preventDefault();
    if (!searchQuery.trim() || !cyRef.current) return;
    const cy = cyRef.current;
    const q = searchQuery.toLowerCase();
    const matched = cy.nodes().filter(node => {
      const label = (node.data('label') || '').toLowerCase();
      const text = (node.data('full_text') || '').toLowerCase();
      const name = (node.data('full_name') || '').toLowerCase();
      const id = (node.data('id') || '').toLowerCase();
      return label.includes(q) || text.includes(q) || name.includes(q) || id.includes(q);
    });

    if (matched.length > 0) {
      cy.elements().addClass('dimmed').removeClass('focused');
      matched.removeClass('dimmed').addClass('focused');
      cy.animate({
        center: { eles: matched.first() },
        zoom: 1.4,
        duration: 500
      });
      setHoveredNode(matched.first().data());
    } else {
      alert(`No graph nodes found matching "${searchQuery}"`);
    }
  };

  const handleZoomIn = () => cyRef.current && cyRef.current.zoom(cyRef.current.zoom() * 1.3);
  const handleZoomOut = () => cyRef.current && cyRef.current.zoom(cyRef.current.zoom() * 0.7);
  const handleFit = () => {
    if (cyRef.current) {
      cyRef.current.elements().removeClass('dimmed focused');
      cyRef.current.fit(undefined, 40);
    }
  };

  return (
    <div className="relative w-full h-[620px] rounded-2xl overflow-hidden bg-[#070b14] border border-purple-500/25 shadow-2xl flex flex-col">
      
      {/* Top Controls Toolbar */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2.5 bg-[#0a0f1d]/90 backdrop-blur-md p-2.5 rounded-xl border border-white/10 shadow-lg">
        
        {/* Left: Cluster Filter Dropdown */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1.5 text-xs text-purple-300 font-mono font-bold pl-1">
            <HiSparkles className="w-4 h-4 text-purple-400" />
            <span className="hidden sm:inline">Clusters:</span>
          </div>
          <select
            value={filterCluster}
            onChange={(e) => setFilterCluster(e.target.value)}
            className="bg-[#080c18] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-purple-500 cursor-pointer max-w-[200px]"
          >
            <option value="all">All Clusters ({clusters.length})</option>
            {clusters.map((c) => (
              <option key={c.cluster_id} value={c.cluster_id}>
                {c.cluster_id}: {c.cluster_name?.slice(0, 22)} ({c.size} claims)
              </option>
            ))}
          </select>
        </div>

        {/* Center: Search Claim or Cluster in Graph */}
        <form onSubmit={handleSearchNode} className="flex items-center space-x-1">
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Find node or topic..."
              className="bg-[#080c18] border border-white/10 rounded-lg pl-7 pr-2 py-1 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-cyan-500 w-36 sm:w-48"
            />
            <HiSearch className="absolute left-2 top-2 text-gray-400 w-3.5 h-3.5" />
          </div>
          <button
            type="submit"
            className="px-2.5 py-1 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-200 border border-cyan-500/40 text-xs font-semibold cursor-pointer"
          >
            Find
          </button>
        </form>

        {/* Right: Layout Switcher & Zoom */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1 bg-[#080c18] p-1 rounded-lg border border-white/10">
            {[
              { id: 'cose', label: 'Force' },
              { id: 'concentric', label: 'Concentric' },
              { id: 'circle', label: 'Circle' },
              { id: 'breadthfirst', label: 'Tree' }
            ].map((layout) => (
              <button
                key={layout.id}
                onClick={() => setActiveLayout(layout.id)}
                className={`px-2 py-1 rounded text-[10px] font-mono font-medium transition cursor-pointer ${
                  activeLayout === layout.id
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {layout.label}
              </button>
            ))}
          </div>

          {/* Zoom Buttons */}
          <div className="flex items-center space-x-1">
            <button
              onClick={handleZoomIn}
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/15 text-white transition cursor-pointer"
              title="Zoom In"
            >
              <HiZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={handleZoomOut}
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/15 text-white transition cursor-pointer"
              title="Zoom Out"
            >
              <HiZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={handleFit}
              className="px-2 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/15 text-cyan-300 text-[10px] font-mono font-bold transition cursor-pointer"
              title="Fit to Screen"
            >
              Fit
            </button>
          </div>
        </div>
      </div>

      {/* Main Cytoscape Canvas */}
      <div ref={containerRef} className="w-full flex-1 bg-[#070b14]" />

      {/* Live Hover/Selection Inspector Card (Floating Bottom-Right) */}
      {hoveredNode && (
        <div className="absolute bottom-4 right-4 z-20 max-w-sm w-full bg-[#0d1322]/95 backdrop-blur-xl p-4 rounded-xl border border-white/15 shadow-2xl animate-fade-in text-xs space-y-2">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <div className="flex items-center space-x-2">
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: hoveredNode.color }}
              ></span>
              <span className="font-mono font-bold text-white uppercase text-[11px]">
                {hoveredNode.type === 'cluster' ? `Cluster: ${hoveredNode.cluster_id}` : `Claim: ${hoveredNode.id}`}
              </span>
            </div>
            <button
              onClick={() => setHoveredNode(null)}
              className="text-gray-400 hover:text-white"
            >
              <HiX className="w-4 h-4" />
            </button>
          </div>

          {hoveredNode.type === 'cluster' ? (
            <div className="space-y-1.5 font-mono text-[11px]">
              <p className="text-gray-200 font-sans font-semibold text-xs m-0">
                {hoveredNode.full_name}
              </p>
              <div className="flex justify-between text-gray-400 pt-1">
                <span>Cluster Size:</span>
                <span className="text-white font-bold">{hoveredNode.claim_count} claims</span>
              </div>
              <div className="flex justify-between text-gray-400">
                <span>Avg Credibility:</span>
                <span className="text-purple-400 font-bold">{hoveredNode.avg_credibility}%</span>
              </div>
              <div className="flex justify-between text-gray-400">
                <span>Risk Level:</span>
                <span className={hoveredNode.risk_level === 'HIGH RISK' ? 'text-rose-400 font-bold' : 'text-amber-400 font-bold'}>
                  {hoveredNode.risk_level}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 text-[11px]">
              <p className="text-gray-200 font-medium m-0 leading-relaxed">
                {hoveredNode.full_text || hoveredNode.label}
              </p>
              <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-gray-400 border-t border-white/5">
                <span>Credibility: <strong className="text-rose-400">{hoveredNode.credibility_score}%</strong></span>
                <span>Platform: <strong className="text-cyan-300">{hoveredNode.platform}</strong></span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cluster Swatches Legend (Floating Bottom-Left) */}
      <div className="absolute bottom-4 left-4 z-20 hidden md:flex flex-wrap items-center gap-2 bg-[#090e1c]/90 backdrop-blur-md px-3 py-2 rounded-xl border border-white/10 shadow-lg text-[10px] font-mono text-gray-300 max-w-lg">
        <span className="text-gray-400 font-bold mr-1">Cluster Hubs:</span>
        {clusters.slice(0, 6).map((c) => (
          <span
            key={c.cluster_id}
            onClick={() => {
              setFilterCluster(c.cluster_id);
              if (onSelectNode) onSelectNode({ ...c, type: 'cluster' });
            }}
            className="flex items-center space-x-1 px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 cursor-pointer transition"
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }}></span>
            <span>{c.cluster_id}</span>
          </span>
        ))}
        {clusters.length > 6 && (
          <span className="text-gray-500">+{clusters.length - 6} more</span>
        )}
      </div>

    </div>
  );
};

export default ClusterGraph;
