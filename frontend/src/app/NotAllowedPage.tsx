import React from 'react';
import { useNavigate } from 'react-router-dom';

export const NotAllowedPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="w-full max-w-xl mx-auto my-12 p-8 bg-white border border-[#EBE8E3] rounded-2xl shadow-xs text-center">
      <div className="w-14 h-14 rounded-full bg-[#FFDCE4] text-[#BA5974] flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
        🔒
      </div>
      <h1 className="text-xl font-extrabold text-gray-900 mb-2">Access Denied (403)</h1>
      <p className="text-xs text-gray-600 mb-6 leading-relaxed">
        You do not have permission to view or manage this resource. Class rosters and administration functions are restricted to authorized instructors and administrators.
      </p>
      <button
        type="button"
        onClick={() => navigate('/classes')}
        className="inline-flex items-center justify-center px-5 py-2 text-xs font-semibold text-white bg-[#79152E] hover:bg-[#621024] rounded-xl shadow-xs transition-colors cursor-pointer"
      >
        Back to My classes
      </button>
    </div>
  );
};
