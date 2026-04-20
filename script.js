class WaterDistributionNetwork {
    constructor() {
        this.canvas = document.getElementById('networkCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.nodes = [];
        this.edges = [];
        this.mstEdges = [];
        this.mode = 'normal';
        this.selectedNode = null;
        this.tempEdgeStart = null;
        this.nodeIdCounter = 1;
        this.edgeIdCounter = 1;
        
        this.initializeEventListeners();
        this.updateInfo();
        this.draw();
    }

    initializeEventListeners() {
        // Canvas events
        this.canvas.addEventListener('click', this.handleCanvasClick.bind(this));
        this.canvas.addEventListener('mousemove', this.handleCanvasMouseMove.bind(this));

        // Button events
        document.getElementById('addNodeBtn').addEventListener('click', () => this.setMode('addNode'));
        document.getElementById('addEdgeBtn').addEventListener('click', () => this.setMode('addEdge'));
        document.getElementById('deleteBtn').addEventListener('click', () => this.setMode('delete'));
        document.getElementById('clearBtn').addEventListener('click', () => this.clearAll());
        document.getElementById('kruskalBtn').addEventListener('click', () => this.runKruskal());
        document.getElementById('primBtn').addEventListener('click', () => this.runPrim());
        document.getElementById('resetMSTBtn').addEventListener('click', () => this.resetMST());

        // Modal events
        document.getElementById('confirmEdgeBtn').addEventListener('click', () => this.confirmEdge());
        document.getElementById('cancelEdgeBtn').addEventListener('click', () => this.cancelEdge());
        document.getElementById('edgeWeightInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.confirmEdge();
        });
    }

    setMode(mode) {
        this.mode = mode;
        this.selectedNode = null;
        this.tempEdgeStart = null;
        
        // Update button states
        document.querySelectorAll('.btn').forEach(btn => btn.classList.remove('active'));
        
        // Update cursor
        this.canvas.classList.remove('edge-mode', 'delete-mode');
        
        switch(mode) {
            case 'addNode':
                document.getElementById('addNodeBtn').classList.add('active');
                this.canvas.style.cursor = 'crosshair';
                break;
            case 'addEdge':
                document.getElementById('addEdgeBtn').classList.add('active');
                this.canvas.classList.add('edge-mode');
                break;
            case 'delete':
                document.getElementById('deleteBtn').classList.add('active');
                this.canvas.classList.add('delete-mode');
                break;
            default:
                this.canvas.style.cursor = 'default';
        }
        
        this.draw();
    }

    handleCanvasClick(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        switch(this.mode) {
            case 'addNode':
                this.addNode(x, y);
                break;
            case 'addEdge':
                this.handleEdgeClick(x, y);
                break;
            case 'delete':
                this.deleteElement(x, y);
                break;
        }
    }

    handleCanvasMouseMove(event) {
        if (this.mode === 'addEdge' && this.tempEdgeStart) {
            const rect = this.canvas.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            
            this.draw();
            this.drawTempEdge(this.tempEdgeStart.x, this.tempEdgeStart.y, x, y);
        }
    }

    addNode(x, y) {
        const node = {
            id: this.nodeIdCounter++,
            x: x,
            y: y,
            label: `J${this.nodeIdCounter - 1}`
        };
        this.nodes.push(node);
        this.updateInfo();
        this.draw();
    }

    handleEdgeClick(x, y) {
        const clickedNode = this.getNodeAt(x, y);
        
        if (!clickedNode) return;
        
        if (!this.tempEdgeStart) {
            this.tempEdgeStart = clickedNode;
            this.selectedNode = clickedNode;
        } else if (clickedNode.id !== this.tempEdgeStart.id) {
            // Check if edge already exists
            const existingEdge = this.edges.find(edge => 
                (edge.from.id === this.tempEdgeStart.id && edge.to.id === clickedNode.id) ||
                (edge.from.id === clickedNode.id && edge.to.id === this.tempEdgeStart.id)
            );
            
            if (!existingEdge) {
                this.pendingEdge = {
                    from: this.tempEdgeStart,
                    to: clickedNode
                };
                this.showEdgeModal();
            }
            
            this.tempEdgeStart = null;
            this.selectedNode = null;
        }
        
        this.draw();
    }

    deleteElement(x, y) {
        // Check for node deletion
        const nodeToDelete = this.getNodeAt(x, y);
        if (nodeToDelete) {
            this.deleteNode(nodeToDelete);
            return;
        }
        
        // Check for edge deletion
        const edgeToDelete = this.getEdgeAt(x, y);
        if (edgeToDelete) {
            this.deleteEdge(edgeToDelete);
        }
    }

    deleteNode(node) {
        // Remove node
        this.nodes = this.nodes.filter(n => n.id !== node.id);
        
        // Remove connected edges
        this.edges = this.edges.filter(e => e.from.id !== node.id && e.to.id !== node.id);
        this.mstEdges = this.mstEdges.filter(e => e.from.id !== node.id && e.to.id !== node.id);
        
        this.updateInfo();
        this.draw();
    }

    deleteEdge(edge) {
        this.edges = this.edges.filter(e => e.id !== edge.id);
        this.mstEdges = this.mstEdges.filter(e => e.id !== edge.id);
        this.updateInfo();
        this.draw();
    }

    getNodeAt(x, y) {
        const radius = 15;
        return this.nodes.find(node => {
            const distance = Math.sqrt(Math.pow(node.x - x, 2) + Math.pow(node.y - y, 2));
            return distance <= radius;
        });
    }

    getEdgeAt(x, y) {
        return this.edges.find(edge => {
            const distance = this.pointToLineDistance(x, y, edge.from.x, edge.from.y, edge.to.x, edge.to.y);
            return distance <= 5;
        });
    }

    pointToLineDistance(px, py, x1, y1, x2, y2) {
        const A = px - x1;
        const B = py - y1;
        const C = x2 - x1;
        const D = y2 - y1;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = -1;
        
        if (lenSq !== 0) param = dot / lenSq;
        
        let xx, yy;
        
        if (param < 0) {
            xx = x1;
            yy = y1;
        } else if (param > 1) {
            xx = x2;
            yy = y2;
        } else {
            xx = x1 + param * C;
            yy = y1 + param * D;
        }
        
        const dx = px - xx;
        const dy = py - yy;
        
        return Math.sqrt(dx * dx + dy * dy);
    }

    showEdgeModal() {
        document.getElementById('edgeModal').style.display = 'block';
        document.getElementById('edgeWeightInput').focus();
    }

    confirmEdge() {
        const weight = parseInt(document.getElementById('edgeWeightInput').value);
        if (weight > 0 && this.pendingEdge) {
            const edge = {
                id: this.edgeIdCounter++,
                from: this.pendingEdge.from,
                to: this.pendingEdge.to,
                weight: weight
            };
            this.edges.push(edge);
            this.updateInfo();
        }
        
        this.cancelEdge();
    }

    cancelEdge() {
        document.getElementById('edgeModal').style.display = 'none';
        document.getElementById('edgeWeightInput').value = '10';
        this.pendingEdge = null;
        this.tempEdgeStart = null;
        this.draw();
    }

    clearAll() {
        if (confirm('Are you sure you want to clear the entire network?')) {
            this.nodes = [];
            this.edges = [];
            this.mstEdges = [];
            this.nodeIdCounter = 1;
            this.edgeIdCounter = 1;
            this.updateInfo();
            this.draw();
        }
    }

    resetMST() {
        this.mstEdges = [];
        document.getElementById('currentAlgorithm').textContent = 'None';
        document.getElementById('mstWeight').textContent = '0';
        this.draw();
    }

    // Kruskal's Algorithm
    runKruskal() {
        if (this.nodes.length < 2) {
            alert('Need at least 2 nodes to create MST');
            return;
        }
        
        this.mstEdges = [];
        const sortedEdges = [...this.edges].sort((a, b) => a.weight - b.weight);
        const parent = {};
        const rank = {};
        
        // Initialize Union-Find
        this.nodes.forEach(node => {
            parent[node.id] = node.id;
            rank[node.id] = 0;
        });
        
        const find = (nodeId) => {
            if (parent[nodeId] !== nodeId) {
                parent[nodeId] = find(parent[nodeId]);
            }
            return parent[nodeId];
        };
        
        const union = (nodeId1, nodeId2) => {
            const root1 = find(nodeId1);
            const root2 = find(nodeId2);
            
            if (root1 !== root2) {
                if (rank[root1] < rank[root2]) {
                    parent[root1] = root2;
                } else if (rank[root1] > rank[root2]) {
                    parent[root2] = root1;
                } else {
                    parent[root2] = root1;
                    rank[root1]++;
                }
                return true;
            }
            return false;
        };
        
        for (const edge of sortedEdges) {
            if (union(edge.from.id, edge.to.id)) {
                this.mstEdges.push(edge);
                if (this.mstEdges.length === this.nodes.length - 1) {
                    break;
                }
            }
        }
        
        const totalWeight = this.mstEdges.reduce((sum, edge) => sum + edge.weight, 0);
        document.getElementById('currentAlgorithm').textContent = "Kruskal's";
        document.getElementById('mstWeight').textContent = totalWeight;
        
        this.draw();
    }

    // Prim's Algorithm
    runPrim() {
        if (this.nodes.length < 2) {
            alert('Need at least 2 nodes to create MST');
            return;
        }
        
        this.mstEdges = [];
        const visited = new Set();
        const minHeap = [];
        
        // Start with first node
        const startNode = this.nodes[0];
        visited.add(startNode.id);
        
        // Add all edges from start node to heap
        this.edges.forEach(edge => {
            if (edge.from.id === startNode.id || edge.to.id === startNode.id) {
                minHeap.push(edge);
            }
        });
        
        while (visited.size < this.nodes.length && minHeap.length > 0) {
            // Find minimum edge that connects to unvisited node
            minHeap.sort((a, b) => a.weight - b.weight);
            
            let minEdge = null;
            let minIndex = -1;
            
            for (let i = 0; i < minHeap.length; i++) {
                const edge = minHeap[i];
                const unvisitedNode = !visited.has(edge.from.id) ? edge.from : 
                                     !visited.has(edge.to.id) ? edge.to : null;
                
                if (unvisitedNode) {
                    minEdge = edge;
                    minIndex = i;
                    break;
                }
            }
            
            if (!minEdge) break;
            
            // Add edge to MST
            this.mstEdges.push(minEdge);
            minHeap.splice(minIndex, 1);
            
            // Add new node to visited
            const newNode = !visited.has(minEdge.from.id) ? minEdge.from : minEdge.to;
            visited.add(newNode.id);
            
            // Add new edges from new node to heap
            this.edges.forEach(edge => {
                if ((edge.from.id === newNode.id || edge.to.id === newNode.id) &&
                    !this.mstEdges.includes(edge)) {
                    minHeap.push(edge);
                }
            });
        }
        
        const totalWeight = this.mstEdges.reduce((sum, edge) => sum + edge.weight, 0);
        document.getElementById('currentAlgorithm').textContent = "Prim's";
        document.getElementById('mstWeight').textContent = totalWeight;
        
        this.draw();
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw edges
        this.edges.forEach(edge => {
            const isInMST = this.mstEdges.some(mstEdge => mstEdge.id === edge.id);
            this.drawEdge(edge, isInMST);
        });
        
        // Draw nodes
        this.nodes.forEach(node => {
            const isSelected = this.selectedNode && this.selectedNode.id === node.id;
            this.drawNode(node, isSelected);
        });
    }

    drawNode(node, isSelected = false) {
        const radius = 15;
        
        // Draw node circle
        this.ctx.beginPath();
        this.ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
        this.ctx.fillStyle = isSelected ? '#fbbf24' : '#3b82f6';
        this.ctx.fill();
        this.ctx.strokeStyle = isSelected ? '#f59e0b' : '#1e40af';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
        
        // Draw node label
        this.ctx.fillStyle = 'white';
        this.ctx.font = 'bold 12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(node.label, node.x, node.y);
    }

    drawEdge(edge, isInMST = false) {
        this.ctx.beginPath();
        this.ctx.moveTo(edge.from.x, edge.from.y);
        this.ctx.lineTo(edge.to.x, edge.to.y);
        this.ctx.strokeStyle = isInMST ? '#ef4444' : '#6b7280';
        this.ctx.lineWidth = isInMST ? 3 : 2;
        this.ctx.stroke();
        
        // Draw weight label
        const midX = (edge.from.x + edge.to.x) / 2;
        const midY = (edge.from.y + edge.to.y) / 2;
        
        this.ctx.fillStyle = 'white';
        this.ctx.fillRect(midX - 15, midY - 10, 30, 20);
        
        this.ctx.fillStyle = isInMST ? '#ef4444' : '#374151';
        this.ctx.font = 'bold 12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(edge.weight, midX, midY);
    }

    drawTempEdge(x1, y1, x2, y2) {
        this.ctx.beginPath();
        this.ctx.moveTo(x1, y1);
        this.ctx.lineTo(x2, y2);
        this.ctx.strokeStyle = '#9ca3af';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
    }

    updateInfo() {
        document.getElementById('nodeCount').textContent = this.nodes.length;
        document.getElementById('edgeCount').textContent = this.edges.length;
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new WaterDistributionNetwork();
});
