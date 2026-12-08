# SyncNote – Manual Test Cases

This document records the main manual test scenarios for SyncNote, a real-time collaborative Markdown editor.

> **Test status note:** The status column reflects workflows that were previously exercised during development. Re-run the tests against the current deployment before treating this document as a release sign-off. Tests not explicitly confirmed are marked **Not yet verified**.

## Test environment

- Application: https://syncnote-jcxl.onrender.com
- Browser: Desktop web browser
- Database: MongoDB Atlas
- Test type: Manual functional testing

## Test cases

| ID | Feature | Test scenario | Expected result | Recorded status |
|---|---|---|---|---|
| TC-01 | Registration | Register a new user with valid details | Account is created and the user can proceed to the application | Verified |
| TC-02 | Login | Log in with valid credentials | User is authenticated and reaches the workspace | Verified |
| TC-03 | Authentication | Open a protected page/API without a valid session | Access is rejected or the user is redirected to login | Verified |
| TC-04 | Logout | Log out and then try to access a protected resource | Session is ended and protected access is denied | Verified |
| TC-05 | Document creation | Create a document with a valid title | New document appears in the workspace | Verified |
| TC-06 | Persistence | Refresh the workspace after creating a document | The document remains available | Verified |
| TC-07 | Rename | Rename an owned document | Updated title is displayed | Verified |
| TC-08 | Delete | Delete a document and refresh the workspace | Deleted document does not reappear | Verified |
| TC-09 | Search | Search for an existing document | Matching document is shown | Verified |
| TC-10 | Search | Search for a title that does not exist | No matching document is shown | Verified |
| TC-11 | Categories | Assign/use Ideas, Backlogs, and Projects categories | Documents appear under the selected category | Verified |
| TC-12 | Pinning | Pin and then unpin a document | Pinned state and workspace listing update correctly | Verified |
| TC-13 | Archiving | Archive a document | Document appears in Archived rather than the active workspace | Verified |
| TC-14 | Restore | Restore an archived document | Document returns to the active workspace | Verified |
| TC-15 | Sharing | Share a document with another registered user | The invited collaborator can see the shared document | Verified |
| TC-16 | Shared workspace | Open Shared with Me as the invited user | Shared document is listed | Verified |
| TC-17 | Viewer permission | Open a shared document with Viewer role | Viewer can view but cannot edit | Verified |
| TC-18 | Editor permission | Open a shared document with Editor role | Editor can make permitted changes | Verified |
| TC-19 | Real-time collaboration | Open the same document in two user sessions and edit | Changes synchronize between collaborators | Verified |
| TC-20 | Version history | Open version history for a document | Available saved versions are listed | Verified |
| TC-21 | Version restore | Restore a previous document version | Document content returns to the selected version | Verified |
| TC-22 | WebSocket origin validation | Attempt a WebSocket/API request from an untrusted origin | Untrusted origin is rejected | Verified |
| TC-23 | Markdown preview | Enter Markdown headings, lists, and formatting | Preview renders supported Markdown formatting | Not yet verified |
| TC-24 | Automatic snapshots | Edit a document and wait for the configured snapshot interval | An automatic version snapshot is created | Not yet verified |
| TC-25 | Mobile layout | Use the application at a narrow mobile viewport | Main workflows remain usable without layout breakage | Not yet verified |

## Notes

- “Verified” means the workflow was reported as successfully tested during development; it is not a guarantee that every browser, device, or edge case has been covered.
- The unverified cases should be executed and their status updated before a formal release.
- Use separate test accounts when checking sharing and role-based permissions.
- Do not include real passwords, JWT secrets, or database credentials in this document.

## Future testing

- Add automated API tests for authentication, document permissions, and validation.
- Add automated tests for collaboration synchronization and version restoration.
- Test supported browsers and mobile viewport sizes.
- Include negative tests for invalid input, expired sessions, and unauthorized document access.
