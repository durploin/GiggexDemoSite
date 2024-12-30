import { useEffect, useRef } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { useQuery } from '@tanstack/react-query';
import type { Job } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';

interface Node {
  id: string;
  name: string;
  group: 'skill' | 'job';
  val: number;
}

interface Link {
  source: string;
  target: string;
  value: number;
}

interface GraphData {
  nodes: Node[];
  links: Link[];
}

interface SkillMatchGraphProps {
  userSkills: string[];
  selectedJobId?: number;
}

export default function SkillMatchGraph({ userSkills, selectedJobId }: SkillMatchGraphProps) {
  const graphRef = useRef<any>();
  
  const { data: jobs, isLoading } = useQuery<Job[]>({
    queryKey: ['/api/jobs/recommendations'],
    enabled: userSkills.length > 0,
  });

  const generateGraphData = (jobs: Job[]): GraphData => {
    const nodes: Node[] = [];
    const links: Link[] = [];
    const addedNodes = new Set<string>();

    // Add user skills as nodes
    userSkills.forEach(skill => {
      if (!addedNodes.has(skill)) {
        nodes.push({
          id: `skill-${skill}`,
          name: skill,
          group: 'skill',
          val: 2, // Size of skill nodes
        });
        addedNodes.add(skill);
      }
    });

    // Add job nodes and create links
    jobs.forEach(job => {
      // Extract skills from job requirements
      const jobSkills = job.requirements
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0);

      // Add job node
      nodes.push({
        id: `job-${job.id}`,
        name: job.title,
        group: 'job',
        val: 1.5, // Size of job nodes
      });

      // Create links between matching skills
      jobSkills.forEach(jobSkill => {
        userSkills.forEach(userSkill => {
          if (jobSkill.toLowerCase().includes(userSkill.toLowerCase())) {
            links.push({
              source: `skill-${userSkill}`,
              target: `job-${job.id}`,
              value: 1
            });
          }
        });
      });
    });

    return { nodes, links };
  };

  useEffect(() => {
    // Adjust graph appearance after render
    if (graphRef.current) {
      graphRef.current.d3Force('charge').strength(-100);
      graphRef.current.d3Force('link').distance(100);
    }
  }, []);

  if (isLoading) {
    return (
      <Card className="p-4 flex items-center justify-center h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </Card>
    );
  }

  if (!jobs || jobs.length === 0) {
    return (
      <Card className="p-4 text-center text-muted-foreground">
        No matching jobs found for your skills.
      </Card>
    );
  }

  const graphData = generateGraphData(jobs);

  return (
    <Card className="p-4">
      <div className="h-[400px] w-full">
        <ForceGraph2D
          ref={graphRef}
          graphData={graphData}
          nodeLabel="name"
          nodeColor={node => node.group === 'skill' ? 'var(--primary)' : '#666'}
          nodeRelSize={6}
          linkWidth={1}
          linkColor={() => '#999'}
          onNodeClick={(node: Node) => {
            if (node.group === 'job') {
              const jobId = parseInt(node.id.split('-')[1]);
              // Handle job selection
              console.log('Selected job:', jobId);
            }
          }}
        />
      </div>
    </Card>
  );
}
