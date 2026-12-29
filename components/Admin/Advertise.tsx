import React from 'react';

// Only announces the setting. Nothing here is saved, and the website shows no adverts.
const Advertise = () => (
  <div className="max-w-3xl">
    <p className="text-lg">Coming soon. Adverts cannot be sold or shown yet.</p>
    <p className="text-gray-600 mt-2">Here you will be able to give a business a place beside the website for a price you agree on. It is optional, and stays off until you turn it on.</p>
    <div className="grid sm:grid-cols-[minmax(0,1fr)_16rem] gap-8 mt-8 items-start">
      <fieldset disabled className="space-y-4 text-gray-600">
        <legend className="sr-only">Advert settings, not available yet</legend>
        <label className="flex items-center gap-3 min-h-[44px]"><input type="checkbox" className="w-5 h-5" /> Show adverts on the website</label>
        {['Name of the business', 'Link to its website', 'Price for one month, in rupees'].map((name) => <label key={name} className="block text-sm font-medium">{name}<input className="mt-1.5 w-full h-11 px-3 bg-gray-100 border border-gray-300 rounded cursor-not-allowed" /></label>)}
      </fieldset>
      <figure>
        <div aria-hidden="true" className="aspect-[4/3] border border-gray-500 rounded p-3 grid grid-cols-[1fr_4.5rem] gap-3"><div className="space-y-2"><div className="h-4 w-2/3 bg-gray-300" /><div className="h-2 bg-gray-200" /><div className="h-2 bg-gray-200" /><div className="h-2 w-4/5 bg-gray-200" /></div><div className="border-2 border-dashed border-gray-500 grid place-items-center text-sm text-gray-600">Advert</div></div>
        <figcaption className="text-sm text-gray-600 mt-2">The place planned for an advert. It will never be on the marksheet or in its PDF.</figcaption>
      </figure>
    </div>
  </div>
);
export default Advertise;
