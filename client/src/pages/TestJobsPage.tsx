import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export default function TestJobsPage() {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const createTestJobs = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/test/add-jobs', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (response.status === 401) {
        // If not authenticated, redirect to login
        toast({
          title: "Authentication Required",
          description: "Please login as a recruiter first",
          variant: "destructive"
        });
        navigate('/login');
        return;
      }

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json();
      toast({
        title: "Success",
        description: `Created ${data.jobsCreated} jobs successfully`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create test jobs",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Create Test Jobs</h1>
      <Button 
        onClick={createTestJobs} 
        disabled={isLoading}
        variant="default"
      >
        {isLoading ? "Creating Jobs..." : "Create Test Jobs"}
      </Button>
    </div>
  );
}