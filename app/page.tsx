'use client';

import { useState, useEffect } from 'react';

// Types
interface TimeSlot {
  start: string;
  end: string;
  display: string;
}

// Configuration - UPDATE THIS WITH YOUR ACTUAL n8n WEBHOOK URL
const N8N_AVAILABILITY_URL = 'https://brickface.app.n8n.cloud/webhook/consolidated-availability';

// Group slots by date for better display
function groupSlotsByDate(slots: TimeSlot[]): Map<string, TimeSlot[]> {
  const grouped = new Map<string, TimeSlot[]>();
  
  for (const slot of slots) {
    const date = new Date(slot.start);
    const dateKey = date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      timeZone: 'America/New_York'
    });
    
    if (!grouped.has(dateKey)) {
      grouped.set(dateKey, []);
    }
    
    grouped.get(dateKey)!.push(slot);
  }
  
  return grouped;
}

// Helper function to get the start of week (Monday) in EST
function getStartOfWeek(date: Date): Date {
  const d = new Date(date);
  // Convert to EST timezone string then back to Date to handle timezone properly
  const estDateString = d.toLocaleString('en-US', { timeZone: 'America/New_York' });
  const estDate = new Date(estDateString);
  
  const day = estDate.getDay();
  const diff = day === 0 ? -6 : 1 - day; // If Sunday (0), go back 6 days to Monday
  
  estDate.setDate(estDate.getDate() + diff);
  estDate.setHours(0, 0, 0, 0);
  
  return estDate;
}

export default function ConsolidatedAvailabilityPage() {
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedWeek, setSelectedWeek] = useState(0); // 0 = this week, 1 = next week, etc.

  // Fetch availability on load and when week changes
  useEffect(() => {
    fetchAvailability();
  }, [selectedWeek]);

  const fetchAvailability = async () => {
    setLoading(true);
    setError(null);
    setAvailableSlots([]);
    
    try {
      // Get current date in EST
      const now = new Date();
      const nowEST = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
      
      // Calculate start of the selected week (Monday)
      const startOfCurrentWeek = getStartOfWeek(nowEST);
      const startDate = new Date(startOfCurrentWeek);
      startDate.setDate(startDate.getDate() + (selectedWeek * 7));
      
      // End date is 7 days from start (covers Monday through Sunday)
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 7);
      endDate.setHours(23, 59, 59, 999);
      
      // Create ISO strings with EST offset
      const startISO = startDate.toISOString();
      const endISO = endDate.toISOString();
      
      console.log('Fetching availability:', { startISO, endISO, selectedWeek });
      
      const params = new URLSearchParams({
        startDate: startISO,
        endDate: endISO
      });
      
      const response = await fetch(`${N8N_AVAILABILITY_URL}?${params}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch availability');
      }
      
      const data = await response.json();
      console.log('Received slots:', data);
      setAvailableSlots(data.slots || []);
      
    } catch (err) {
      setError('Unable to load available times. Please try again.');
      console.error('Availability fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const groupedSlots = groupSlotsByDate(availableSlots);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-4xl mx-auto p-6">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg p-8 mb-6 text-center">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            Garden State Brickface & Siding
          </h1>
          <p className="text-gray-600">Sales Team Availability</p>
        </div>

        {/* Week Navigation */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSelectedWeek(Math.max(0, selectedWeek - 1))}
              disabled={selectedWeek === 0 || loading}
              className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg disabled:text-gray-400 disabled:hover:bg-transparent transition-colors"
            >
              ← Previous Week
            </button>
            
            <span className="text-lg font-semibold text-gray-700">
              {selectedWeek === 0 
                ? 'Current Week' 
                : selectedWeek === 1 
                ? 'Next Week' 
                : `${selectedWeek} Weeks Out`}
            </span>
            
            <button
              onClick={() => setSelectedWeek(selectedWeek + 1)}
              disabled={loading || selectedWeek >= 8}
              className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg disabled:text-gray-400 disabled:hover:bg-transparent transition-colors"
            >
              Next Week →
            </button>
          </div>
        </div>

        {/* Available Time Slots */}
        <div className="bg-white rounded-xl shadow-lg p-8">
          <h2 className="text-2xl font-semibold text-gray-800 mb-6">Available Times</h2>
          
          {loading && (
            <div className="text-center py-12">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
              <p className="mt-4 text-gray-600">Loading available times...</p>
            </div>
          )}
          
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
              <p className="text-red-800 mb-3">{error}</p>
              <button
                onClick={fetchAvailability}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Retry
              </button>
            </div>
          )}
          
          {!loading && !error && availableSlots.length === 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
              <p className="text-yellow-800">
                No available times for this week. Please try a different week.
              </p>
            </div>
          )}
          
          {!loading && availableSlots.length > 0 && (
            <div className="space-y-6">
              {Array.from(groupedSlots.entries()).map(([dateKey, slots]) => (
                <div key={dateKey} className="border-b border-gray-200 last:border-b-0 pb-6 last:pb-0">
                  <h3 className="text-lg font-semibold text-gray-700 mb-3">{dateKey}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {slots.map((slot, index) => {
                      const time = new Date(slot.start).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        hour12: true,
                        timeZone: 'America/New_York'
                      });
                      
                      return (
                        <div
                          key={index}
                          className="px-4 py-3 bg-green-50 border border-green-200 rounded-lg text-center hover:bg-green-100 transition-colors cursor-pointer"
                        >
                          <span className="text-green-800 font-medium">{time}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-gray-600">
          <p></p>
        </div>
      </div>
    </div>
  );
}
