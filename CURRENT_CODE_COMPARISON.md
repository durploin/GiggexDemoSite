# Current Code Comparison: Profession vs City Selection

## 1. Data Definitions & Types

### Profession
```typescript
const PROFESSIONS = {
  1: "Nurse Practitioner",
  2: "Physician", 
  3: "Physician Assistant",
  4: "Allied Health",
  5: "Registered Nurse",
  6: "Medical Technologist"
};
```

### City
```typescript
interface City {
  id: number;
  name: string;
  location: {
    lat: number;
    lng: number;
  };
}
```

## 2. Data Loading

### Profession (Static)
```typescript
// No data loading needed - using static PROFESSIONS object
```

### City (Dynamic via React Query)
```typescript
const { data: cities = [], isLoading: isLoadingCities } = useQuery<City[]>({
  queryKey: ['/api/cities'],
});
```

## 3. Form State Management

### Shared Form Schema
```typescript
const profileSchema = z.object({
  // ... other fields
  professionId: z.number(),
  preferred_city_id: z.number().optional(),
  // ... other fields
});

const form = useForm<z.infer<typeof profileSchema>>({
  resolver: zodResolver(profileSchema),
  defaultValues: {
    // ... other fields
    professionId: 5, // Default to Registered Nurse
    preferred_city_id: undefined,
    // ... other fields
  }
});
```

## 4. UI Components

### Profession Selection
```typescript
<FormField
  control={form.control}
  name="professionId"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Profession</FormLabel>
      <FormControl>
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(PROFESSIONS).map(([id, name]) => (
            <button
              key={id}
              type="button"
              onClick={() => field.onChange(Number(id))}
              className={`w-full text-left px-2 py-1 text-xs transition-colors ${
                field.value === Number(id)
                  ? "bg-primary/25 text-primary font-medium"
                  : "hover:bg-accent"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

### City Selection
```typescript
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
                field.value === city.id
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
```

## 5. Form Submission

Both fields are submitted together in the same mutation:

```typescript
const updateProfile = useMutation({
  mutationFn: async (values: z.infer<typeof profileSchema>) => {
    const response = await fetch("/api/user/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        specialtyIds,
        shiftTypeIds,
        preferred_city_id: values.preferred_city_id || null,
      }),
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    return response.json();
  }
});
```

## Key Differences

1. Data Source:
   - Profession: Hardcoded object (PROFESSIONS)
   - Cities: Loaded dynamically via API (/api/cities)

2. Data Structure:
   - Profession: Simple id -> name mapping
   - Cities: Complex objects with location data

3. Form Integration:
   - Both use the same form control pattern
   - Both use the same button grid layout
   - Both have identical selection behavior and styling

The implementation is nearly identical between the two, with the main difference being how the data is sourced (static vs API).
