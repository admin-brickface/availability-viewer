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
      // Calculate date range for selected week
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + (selectedWeek * 7));
      startDate.setHours(0, 0, 0, 0);
      
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + 7);

      const params = new URLSearchParams({
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString()
      });

      const response = await fetch(`${N8N_AVAILABILITY_URL}?${params}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch availability');
      }

      const data = await response.json();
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
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900">Garden State Brickface & Siding</h1>
            <p className="text-gray-600">Sales Team Availability</p>
          </div>
        </div>

        {/* Week Navigation */}
        <div className="bg-white rounded-lg shadow-lg p-4 mb-6">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setSelectedWeek(Math.max(0, selectedWeek - 1))}
              disabled={selectedWeek === 0 || loading}
              className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg disabled:text-gray-400 disabled:hover:bg-transparent transition-colors"
            >
              ← Previous Week
            </button>
            <span className="font-medium text-gray-900">
              {selectedWeek === 0 ? 'This Week' : selectedWeek === 1 ? 'Next Week' : `${selectedWeek} Weeks Out`}
            </span>
            <button
              onClick={() => setSelectedWeek(selectedWeek + 1)}
              disabled={loading || selectedWeek >= 4}
              className="px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg disabled:text-gray-400 disabled:hover:bg-transparent transition-colors"
            >
              Next Week →
            </button>
          </div>
        </div>

        {/* Available Time Slots */}
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Available Times</h2>
          
          {loading && (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-blue-600 border-t-transparent"></div>
              <p className="text-gray-600 mt-2">Loading available times...</p>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
              {error}
              <button 
                onClick={fetchAvailability}
                className="ml-2 text-red-800 underline hover:no-underline"
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !error && availableSlots.length === 0 && (
            <p className="text-gray-600 text-center py-4">
              No available times for this week. Please try a different week.
            </p>
          )}

          {!loading && availableSlots.length > 0 && (
            <div className="space-y-6">
              {Array.from(groupedSlots.entries()).map(([dateKey, slots]) => (
                <div key={dateKey}>
                  <h3 className="font-medium text-gray-900 mb-3 border-b pb-2">{dateKey}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                          className="p-3 rounded-lg border text-sm font-medium bg-green-50 text-green-800 border-green-200 text-center"
                        >
                          {time}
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
        <div className="text-center mt-6 text-gray-500 text-sm">
          <p>To schedule an appointment, call <a href="tel:9082905611" className="text-blue-600 hover:underline">(908) 290-5611</a></p>
        </div>
      </div>
    </div>
  );
}
