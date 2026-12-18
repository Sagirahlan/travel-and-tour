<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Staff\StoreStaffRequest;
use App\Http\Requests\Api\Staff\UpdateStaffRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class StaffController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(): AnonymousResourceCollection
    {
        return UserResource::collection(User::query()->orderBy('name')->get());
    }

    public function store(StoreStaffRequest $request): JsonResponse
    {
        $staff = User::create([
            ...$request->validated(),
            'email_verified_at' => now(),
        ]);

        $this->auditLogger->log(
            'staff.created',
            'Staff account created for '.$staff->name.'.',
            $staff,
            ['role' => $staff->role],
            $request->user(),
        );

        return (new UserResource($staff))->response()->setStatusCode(201);
    }

    public function update(UpdateStaffRequest $request, User $staff): UserResource
    {
        $data = $request->validated();
        $newRole = $data['role'] ?? $staff->role;
        $newActive = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : (bool) $staff->is_active;

        if ($staff->role === 'manager' && $staff->is_active && ($newRole !== 'manager' || ! $newActive)) {
            $otherManagers = User::query()
                ->where('role', 'manager')
                ->where('is_active', true)
                ->whereKeyNot($staff->id)
                ->count();

            if ($otherManagers === 0) {
                throw ValidationException::withMessages([
                    'role' => ['At least one active manager is required.'],
                ]);
            }
        }

        $staff->fill($data)->save();

        $this->auditLogger->log(
            'staff.updated',
            'Staff account for '.$staff->name.' was updated.',
            $staff,
            ['changes' => array_keys($data), 'role' => $staff->role, 'is_active' => $staff->is_active],
            $request->user(),
        );

        return new UserResource($staff->fresh());
    }

    public function destroy(Request $request, User $staff): Response
    {
        if ($staff->id === $request->user()->id) {
            throw ValidationException::withMessages([
                'staff' => ['You cannot delete your own account.'],
            ]);
        }

        if ($staff->role === 'manager' && $staff->is_active) {
            $otherManagers = User::query()
                ->where('role', 'manager')
                ->where('is_active', true)
                ->whereKeyNot($staff->id)
                ->count();

            if ($otherManagers === 0) {
                throw ValidationException::withMessages([
                    'staff' => ['At least one active manager is required.'],
                ]);
            }
        }

        $this->auditLogger->log(
            'staff.deleted',
            'Staff account for '.$staff->name.' was deleted.',
            $staff,
            ['role' => $staff->role],
            $request->user(),
        );

        $staff->delete();

        return response()->noContent();
    }
}
