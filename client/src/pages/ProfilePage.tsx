import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";

// Type definitions
interface Specialty {
  id: number;
  name: string;
}

interface UserProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  professionId: number;
  specialties: Specialty[];
  yearsOfExperience: number;
  certifications: string[];
  defaultLocationName?: string;
  defaultRadius?: number;
  preferredShiftTypeId?: number;
  role: string;
}

// Form validation schema
const profileSchema = z.object({
  username: z.string().min(1, "Username is required"),
  email: z.string().email("Invalid email address"),
  fullName: z.string().min(1, "Full name is required"),
  professionId: z.number(),
  yearsOfExperience: z.number().min(0),
  certifications: z.array(z.string()),
  defaultLocationName: z.string(),
  defaultRadius: z.number().min(1),
  preferredShiftTypeId: z.number().optional(),
});

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState("basic-info");
  const [selectedSpecialtyIds, setSelectedSpecialtyIds] = useState<Set<number>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch user profile data
  const { data: profile, isLoading: isLoadingProfile } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
  });

  // Initialize form with default values
  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      fullName: "",
      professionId: 5,
      yearsOfExperience: 0,
      certifications: [],
      defaultLocationName: "",
      defaultRadius: 50,
      preferredShiftTypeId: undefined,
    },
  });

  // Update form when profile data is loaded
  useEffect(() => {
    if (profile) {
      form.reset({
        username: profile.username || "",
        email: profile.email || "",
        fullName: profile.fullName || "",
        professionId: profile.professionId || 5,
        yearsOfExperience: profile.yearsOfExperience || 0,
        certifications: profile.certifications || [],
        defaultLocationName: profile.defaultLocationName || "",
        defaultRadius: profile.defaultRadius || 50,
        preferredShiftTypeId: profile.preferredShiftTypeId,
      });
      setSelectedSpecialtyIds(new Set(profile.specialties?.map(s => s.id) || []));
    }
  }, [profile]);

  // Handle form submission
  const updateProfile = useMutation({
    mutationFn: async (values: z.infer<typeof profileSchema>) => {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          specialtyIds: Array.from(selectedSpecialtyIds)
        }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['/api/user/profile'], data);
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({
        title: "Success",
        description: "Profile updated successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (data: z.infer<typeof profileSchema>) => {
    await updateProfile.mutateAsync(data);
  };

  // Show loading state
  if (isLoadingProfile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  // Render form
  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <Card>
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="basic-info">Basic Info</TabsTrigger>
                  <TabsTrigger value="preferences">Preferences</TabsTrigger>
                </TabsList>

                <TabsContent value="basic-info" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="fullName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input {...field} type="email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="yearsOfExperience"
                    render={({ field: { onChange, ...field } }) => (
                      <FormItem>
                        <FormLabel>Years of Experience</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            type="number" 
                            min="0"
                            onChange={e => onChange(Number(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                <TabsContent value="preferences" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="defaultLocationName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default Location</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="defaultRadius"
                    render={({ field: { onChange, ...field } }) => (
                      <FormItem>
                        <FormLabel>Default Search Radius (miles)</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            type="number" 
                            min="1"
                            onChange={e => onChange(Number(e.target.value))}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>
              </Tabs>

              <div className="pt-6 space-x-2 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (profile) {
                      form.reset({
                        username: profile.username,
                        email: profile.email,
                        fullName: profile.fullName,
                        professionId: profile.professionId,
                        yearsOfExperience: profile.yearsOfExperience || 0,
                        certifications: profile.certifications || [],
                        defaultLocationName: profile.defaultLocationName || "",
                        defaultRadius: profile.defaultRadius || 50,
                        preferredShiftTypeId: profile.preferredShiftTypeId,
                      });
                      setSelectedSpecialtyIds(new Set(profile.specialties?.map(s => s.id) || []));
                    }
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={updateProfile.isPending}>
                  {updateProfile.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}