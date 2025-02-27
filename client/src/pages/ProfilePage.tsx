import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface City {
  id: number;
  name: string;
  location: {
    lat: number;
    lng: number;
  };
}

interface UserProfile {
  id: number;
  preferred_city_id: number | null;
  defaultRadius: number;
}

const formSchema = z.object({
  preferred_city_id: z.number().nullable(),
  defaultRadius: z.number().min(1).max(500),
});

export default function ProfilePage() {
  const [activeTab] = useState("locations");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Query profile first
  const { data: profile, isLoading: isLoadingProfile } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile']
  });

  // Initialize form with default values
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      preferred_city_id: profile?.preferred_city_id || null,
      defaultRadius: profile?.defaultRadius || 50,
    }
  });

  // Then load cities
  const { data: cities = [], isLoading: isLoadingCities } = useQuery<City[]>({
    queryKey: ['/api/cities']
  });

  // Update form when profile changes
  useEffect(() => {
    if (profile) {
      console.log('Setting form values from profile:', {
        preferred_city_id: profile.preferred_city_id,
        defaultRadius: profile.defaultRadius
      });
      form.reset({
        preferred_city_id: profile.preferred_city_id,
        defaultRadius: profile.defaultRadius,
      });
    }
  }, [profile, form]);

  const updateProfile = useMutation({
    mutationFn: async (values: z.infer<typeof formSchema>) => {
      console.log('Submitting values:', values);
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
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
      queryClient.invalidateQueries({ queryKey: ['/api/cities/location'] });
      toast({
        title: "Success",
        description: "Profile updated successfully",
      });
    },
  });

  if (isLoadingProfile || isLoadingCities) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-border" />
      </div>
    );
  }

  const currentCityId = form.watch("preferred_city_id");
  console.log('Current city ID:', currentCityId);

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <Card>
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => updateProfile.mutateAsync(data))} className="space-y-6">
              <Tabs value={activeTab}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="basic-info">Basic Info</TabsTrigger>
                  <TabsTrigger value="locations">Locations</TabsTrigger>
                </TabsList>

                <TabsContent value="locations" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="preferred_city_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default City</FormLabel>
                        <FormControl>
                          <div className="grid grid-cols-3 gap-2">
                            {cities.map((city) => (
                              <button
                                key={city.id}
                                type="button"
                                onClick={() => field.onChange(city.id)}
                                className={`w-full text-left px-2 py-1 text-xs transition-colors ${
                                  currentCityId === city.id
                                    ? "bg-primary/25 text-primary font-medium"
                                    : "hover:bg-accent"
                                }`}
                              >
                                {city.name}
                              </button>
                            ))}
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="defaultRadius"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default Search Radius (miles)</FormLabel>
                        <FormControl>
                          <Input {...field} type="number" min="1" max="500" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>
                <TabsContent value="basic-info" className="space-y-4 mt-4">
                  {/* Basic info fields removed for clarity */}
                </TabsContent>
              </Tabs>

              <div className="pt-6 space-x-2 flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (profile) {
                      form.reset({
                        preferred_city_id: profile.preferred_city_id,
                        defaultRadius: profile.defaultRadius,
                      });
                    }
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit">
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