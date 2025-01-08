import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useUser } from "@/hooks/use-user";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";

// Add types for API responses
interface Specialty {
  id: number;
  name: string;
}

interface UserSpecialty {
  id: number;
  name: string;
}

const profileSchema = z.object({
  username: z.string(),
  email: z.string().email(),
  fullName: z.string(),
  professionId: z.number(),
  specialtyIds: z.array(z.number()).default([]),
  yearsOfExperience: z.number().default(0),
  certifications: z.array(z.string()).default([]),
  defaultLocationName: z.string().optional(),
  defaultRadius: z.number().default(50),
  preferredShiftType: z.string().default('all'),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const [activeTab, setActiveTab] = useState("basic-info");
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: "",
      email: "",
      fullName: "",
      professionId: 5,
      specialtyIds: [],
      yearsOfExperience: 0,
      certifications: [],
      defaultLocationName: "",
      defaultRadius: 50,
      preferredShiftType: "all",
    }
  });

  // Load user specialties with proper typing
  const { data: userSpecialties = [] } = useQuery<UserSpecialty[]>({
    queryKey: ['/api/user/specialties'],
    enabled: !!user?.id,
  });

  // Load specialties when profession changes
  const currentProfessionId = form.watch("professionId");
  const { data: specialties = [], isLoading: isLoadingSpecialties } = useQuery<Specialty[]>({
    queryKey: [`/api/professions/${currentProfessionId}/specialties`],
    enabled: !!currentProfessionId,
  });

  // Clear specialties when profession changes
  useEffect(() => {
    form.setValue('specialtyIds', []);
  }, [currentProfessionId, form]);

  // Update form when user data changes
  useEffect(() => {
    if (user) {
      form.reset({
        username: user.username || "",
        email: user.email || "",
        fullName: user.fullName || "",
        professionId: user.professionId || 5,
        specialtyIds: user.specialtyIds || [],
        yearsOfExperience: user.yearsOfExperience || 0,
        certifications: user.certifications || [],
        defaultLocationName: user.defaultLocationName || "",
        defaultRadius: user.defaultRadius || 50,
        preferredShiftType: user.preferredShiftType || "all",
      });
    }
  }, [user, form]);

  // Load user's specialties when component mounts or changes
  useEffect(() => {
    if (userSpecialties.length > 0) {
      const specialtyIds = userSpecialties.map(specialty => specialty.id);
      form.setValue('specialtyIds', specialtyIds);
    }
  }, [userSpecialties, form]);

  const updateProfile = useMutation({
    mutationFn: async (values: ProfileFormValues) => {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          professionId: Number(values.professionId),
          specialtyIds: values.specialtyIds.map(id => Number(id))
        }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['/api/user'], data);
      // Invalidate both user and specialties queries to ensure data consistency
      queryClient.invalidateQueries({ queryKey: ['/api/user/specialties'] });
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

  const onSubmit = async (values: ProfileFormValues) => {
    await updateProfile.mutateAsync(values);
  };

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <Card>
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                {/* Specialty Selection Tab Content */}
                <TabsContent value="specialties" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="specialtyIds"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Select Specialties</FormLabel>
                        <FormControl>
                          <div className="grid grid-cols-4 gap-2">
                            {isLoadingSpecialties ? (
                              <div className="col-span-4 flex justify-center py-4">
                                <Loader2 className="h-6 w-6 animate-spin" />
                              </div>
                            ) : (
                              specialties.map((specialty) => (
                                <button
                                  key={specialty.id}
                                  type="button"
                                  onClick={() => {
                                    const newValue = field.value.includes(specialty.id)
                                      ? field.value.filter(id => id !== specialty.id)
                                      : [...field.value, specialty.id];
                                    field.onChange(newValue);
                                  }}
                                  className={`w-full text-left px-2 py-1 rounded-sm text-xs transition-colors
                                    ${field.value.includes(specialty.id)
                                      ? "bg-primary/25 text-primary font-medium"
                                      : "hover:bg-accent"
                                    }`}
                                >
                                  {specialty.name}
                                </button>
                              ))
                            )}
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>

                {/* Save Button */}
                <div className="pt-6 space-x-2 flex justify-end">
                  <Button
                    type="submit"
                    disabled={updateProfile.isPending}
                  >
                    {updateProfile.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Changes
                  </Button>
                </div>
              </Tabs>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}