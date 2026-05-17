"use client";

import NextLink from "next/link";
import {
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CardHeader,
  Container,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Image,
  Input,
  Select,
  SimpleGrid,
  Stack,
  Stat,
  StatLabel,
  StatNumber,
  Text,
  Textarea,
} from "@chakra-ui/react";
import {
  AppShell,
  Banner,
  BannerDescription,
  BannerIcon,
  BannerTitle,
  Navbar,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  SearchInput,
  StructuredList,
  StructuredListCell,
  StructuredListItem,
} from "@saas-ui/react";
import {
  assignJudgeToEventAction,
  createEventAction,
  createJudgeAction,
  lockScoreDraft,
  removeJudgeAction,
  unassignJudgeFromEventAction,
  validateScoreDraft,
} from "@/app/actions";
import { AutoRefresh } from "@/app/components/auto-refresh";
import type {
  AdminApplication,
  AdminEventOverview,
  AdminJudge,
  DashboardStat,
  LeaderboardEntry,
  ScoreValidationItem,
} from "@/lib/db";

type AdminScreenProps = {
  data: {
    stats: DashboardStat[];
    events: AdminEventOverview[];
    judges: AdminJudge[];
    leaderboard: LeaderboardEntry[];
    applications: AdminApplication[];
    validationQueue: ScoreValidationItem[];
  };
  error?: string;
  message?: string;
};

function formatDate(dateString: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(dateString));
}

function formatStatus(status: string) {
  return status.replace("-", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function statusColor(status: string) {
  switch (status) {
    case "approved":
    case "validated":
    case "Open":
      return "green";
    case "pending":
    case "draft":
    case "waitlisted":
      return "orange";
    case "locked":
      return "blue";
    case "disqualified":
    case "rejected":
      return "red";
    default:
      return "gray";
  }
}

function memberSummary(
  members: Array<{ name: string; registrationNumber: string | null }>,
) {
  return members
    .map((member) =>
      member.registrationNumber
        ? `${member.name} (${member.registrationNumber})`
        : member.name,
    )
    .join(", ");
}

function renderBanner(message: string | undefined, error: string | undefined) {
  if (message) {
    const labels: Record<string, string> = {
      "event-created": "The new event has been added.",
      "judge-created": "The judge account has been added.",
      "judge-removed": "The judge has been removed from active access.",
      "judge-assigned": "The judge was assigned to the event.",
      "judge-unassigned": "The judge was removed from the event.",
      "application-approved": "The application was approved.",
      "application-rejected": "The application was rejected.",
      "score-validated": "The selected score was reviewed successfully.",
      "score-locked": "The selected score is now locked.",
    };

    if (labels[message]) {
      return (
        <Banner status="success" borderRadius="xl">
          <BannerIcon />
          <Box>
            <BannerTitle>Update</BannerTitle>
            <BannerDescription>{labels[message]}</BannerDescription>
          </Box>
        </Banner>
      );
    }
  }

  if (error) {
    const labels: Record<string, string> = {
      "invalid-event": "Event name, description, and summary are required.",
      "invalid-schedule": "Choose a valid start time and end time.",
      "invalid-application": "The selected application could not be processed.",
      "invalid-judge": "Judge name, expertise, username, and a 6+ character access code are required.",
      "judge-exists": "A judge with that username already exists.",
      "invalid-assignment": "Choose a valid judge and event.",
      "event-full": "The event is already at approved capacity.",
      "invalid-draft": "The selected score could not be processed.",
    };

    return (
      <Banner status="error" borderRadius="xl">
        <BannerIcon />
        <Box>
          <BannerTitle>Action needed</BannerTitle>
          <BannerDescription>
            {labels[error] ?? "The requested action could not be completed."}
          </BannerDescription>
        </Box>
      </Banner>
    );
  }

  return null;
}

export function AdminScreen({ data, error, message }: AdminScreenProps) {
  return (
    <AppShell
      minH="100vh"
      bg="transparent"
      navbar={
        <Navbar borderBottomWidth="1px" borderColor="blackAlpha.100" bg="whiteAlpha.900">
          <NavbarBrand>
            <HStack spacing="3">
              <Image src="/globe.svg" alt="EMS" boxSize="28px" />
              <Heading size="md">EMS Admin</Heading>
            </HStack>
          </NavbarBrand>
          <NavbarContent justifyContent="end" spacing="4">
            <NavbarItem>
              <Box display={{ base: "none", lg: "block" }} w="260px">
                <SearchInput placeholder="Search events or entries" size="sm" />
              </Box>
            </NavbarItem>
            <NavbarItem>
              <Button as={NextLink} href="/judge" size="sm" variant="outline">
                Judge
              </Button>
            </NavbarItem>
            <NavbarItem>
              <Button as={NextLink} href="/" size="sm" variant="outline">
                Student portal
              </Button>
            </NavbarItem>
          </NavbarContent>
        </Navbar>
      }
    >
      <AutoRefresh />
      <Container maxW="7xl" py={{ base: 6, md: 10 }}>
        <Stack spacing="8">
          <Card borderRadius="2xl" boxShadow="xl" bg="whiteAlpha.950">
            <CardBody>
              <Flex
                align={{ base: "start", lg: "center" }}
                direction={{ base: "column", lg: "row" }}
                gap="5"
                justify="space-between"
              >
                <Box>
                  <Badge
                    colorScheme="teal"
                    px="3"
                    py="1"
                    borderRadius="full"
                    textTransform="uppercase"
                    letterSpacing="widest"
                  >
                    Admin Console
                  </Badge>
                  <Heading size="2xl" mt="4">
                    Oversee teams, judges, events, and the scoreboard.
                  </Heading>
                  <Text mt="3" color="gray.600" maxW="2xl">
                    Admin creates the event structure, manages judge access, assigns
                    judges, and locks final scores after judge review.
                  </Text>
                </Box>
                <Button as={NextLink} href="/" variant="outline">
                  Open student portal
                </Button>
              </Flex>
            </CardBody>
          </Card>

          <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} spacing="5">
            {data.stats.map((stat) => (
              <Card key={stat.label} borderRadius="2xl" boxShadow="lg">
                <CardBody>
                  <Stat>
                    <StatLabel>{stat.label}</StatLabel>
                    <StatNumber>{stat.value}</StatNumber>
                  </Stat>
                </CardBody>
              </Card>
            ))}
          </SimpleGrid>

          {renderBanner(message, error)}

          <SimpleGrid columns={{ base: 1, xl: 2 }} spacing="6" id="event-config">
            <Card borderRadius="2xl" boxShadow="lg">
              <CardHeader>
                <Heading size="md">Create event</Heading>
                <Text mt="2" color="gray.500">
                  Add a new event to the schedule.
                </Text>
              </CardHeader>
              <CardBody pt="0">
                <form action={createEventAction}>
                  <Stack spacing="4">
                    <FormControl isRequired>
                      <FormLabel>Event name</FormLabel>
                      <Input name="name" placeholder="Campus Pitch Duel" />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel>Description</FormLabel>
                      <Textarea
                        name="description"
                        rows={4}
                        placeholder="Short event description"
                      />
                    </FormControl>
                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing="4">
                      <FormControl>
                        <FormLabel>Event type</FormLabel>
                        <Select name="eventType" defaultValue="individual">
                          <option value="individual">Individual</option>
                          <option value="team">Team</option>
                        </Select>
                      </FormControl>
                      <FormControl>
                        <FormLabel>Team size</FormLabel>
                        <Input name="teamSize" type="number" min="1" defaultValue="1" />
                      </FormControl>
                      <FormControl>
                        <FormLabel>Capacity</FormLabel>
                        <Input
                          name="maxParticipants"
                          type="number"
                          min="1"
                          defaultValue="30"
                        />
                      </FormControl>
                    </SimpleGrid>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing="4">
                      <FormControl isRequired>
                        <FormLabel>Start time</FormLabel>
                        <Input name="startAt" type="datetime-local" />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>End time</FormLabel>
                        <Input name="endAt" type="datetime-local" />
                      </FormControl>
                    </SimpleGrid>
                    <FormControl isRequired>
                      <FormLabel>Summary</FormLabel>
                      <Textarea
                        name="ruleSummary"
                        rows={4}
                        placeholder="Short event summary"
                      />
                    </FormControl>
                    <Button type="submit" colorScheme="teal">
                      Create event
                    </Button>
                  </Stack>
                </form>
              </CardBody>
            </Card>

            <Card borderRadius="2xl" boxShadow="lg">
              <CardHeader>
                <Heading size="md">Current events</Heading>
                <Text mt="2" color="gray.500">
                  Schedules, team settings, and assigned judges.
                </Text>
              </CardHeader>
              <CardBody pt="0">
                <Stack spacing="4">
                  {data.events.map((event) => (
                    <Card key={event.id} variant="outline" borderRadius="xl">
                      <CardBody>
                        <Stack spacing="3">
                          <Flex align="start" justify="space-between" gap="3">
                            <Box>
                              <Heading size="sm">{event.name}</Heading>
                              <Text mt="1" color="gray.500" fontSize="sm">
                                {formatDate(event.startAt)}
                              </Text>
                            </Box>
                            <Badge colorScheme={statusColor(event.status)}>
                              {event.status}
                            </Badge>
                          </Flex>
                          <HStack spacing="2" flexWrap="wrap">
                            <Badge variant="subtle" colorScheme="purple">
                              {event.eventType === "team" ? "Team" : "Individual"}
                            </Badge>
                            <Badge variant="subtle" colorScheme="cyan">
                              Team size {event.teamSize}
                            </Badge>
                            <Badge variant="subtle" colorScheme="gray">
                              Capacity {event.maxParticipants}
                            </Badge>
                          </HStack>
                          <Text fontSize="sm" color="gray.600">
                            Judges: {event.judges.join(", ")}
                          </Text>
                          <Text fontSize="xs" color="gray.500">
                            Assigned judges maintain entry review and score drafts.
                          </Text>
                        </Stack>
                      </CardBody>
                    </Card>
                  ))}
                </Stack>
              </CardBody>
            </Card>
          </SimpleGrid>

          <SimpleGrid columns={{ base: 1, xl: 2 }} spacing="6" id="judges">
            <Card borderRadius="2xl" boxShadow="lg">
              <CardHeader>
                <Heading size="md">Add judge</Heading>
                <Text mt="2" color="gray.500">
                  Create judge access for request review and scoring.
                </Text>
              </CardHeader>
              <CardBody pt="0">
                <form action={createJudgeAction}>
                  <Stack spacing="4">
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing="4">
                      <FormControl isRequired>
                        <FormLabel>Name</FormLabel>
                        <Input name="name" placeholder="Judge name" />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Expertise</FormLabel>
                        <Input name="expertise" placeholder="Music, dance, robotics" />
                      </FormControl>
                    </SimpleGrid>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing="4">
                      <FormControl isRequired>
                        <FormLabel>Username</FormLabel>
                        <Input name="username" placeholder="judge.username" />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Access code</FormLabel>
                        <Input
                          name="accessCode"
                          type="password"
                          placeholder="6+ characters"
                        />
                      </FormControl>
                    </SimpleGrid>
                    <Button type="submit" colorScheme="teal">
                      Add judge
                    </Button>
                  </Stack>
                </form>
              </CardBody>
            </Card>

            <Card borderRadius="2xl" boxShadow="lg">
              <CardHeader>
                <Heading size="md">Judge assignments</Heading>
                <Text mt="2" color="gray.500">
                  Assign judges to events they will maintain.
                </Text>
              </CardHeader>
              <CardBody pt="0">
                <Stack spacing="5">
                  <form action={assignJudgeToEventAction}>
                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing="3">
                      <FormControl isRequired>
                        <FormLabel>Judge</FormLabel>
                        <Select name="judgeId" placeholder="Select judge">
                          {data.judges.map((judge) => (
                            <option key={judge.id} value={judge.id}>
                              {judge.name}
                            </option>
                          ))}
                        </Select>
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Event</FormLabel>
                        <Select name="eventId" placeholder="Select event">
                          {data.events.map((event) => (
                            <option key={event.id} value={event.id}>
                              {event.name}
                            </option>
                          ))}
                        </Select>
                      </FormControl>
                      <FormControl>
                        <FormLabel visibility="hidden">Assign</FormLabel>
                        <Button type="submit" colorScheme="teal" w="full">
                          Assign
                        </Button>
                      </FormControl>
                    </SimpleGrid>
                  </form>

                  <Stack spacing="4">
                    {data.judges.map((judge) => (
                      <Card key={judge.id} borderRadius="xl" variant="outline">
                        <CardBody>
                          <Stack spacing="3">
                            <Flex align="start" justify="space-between" gap="3">
                              <Box>
                                <Heading size="sm">{judge.name}</Heading>
                                <Text color="gray.500" fontSize="sm">
                                  {judge.username} / {judge.expertise}
                                </Text>
                              </Box>
                              <form action={removeJudgeAction}>
                                <input
                                  type="hidden"
                                  name="judgeId"
                                  value={judge.id}
                                />
                                <Button type="submit" size="sm" variant="outline">
                                  Remove
                                </Button>
                              </form>
                            </Flex>
                            <HStack spacing="2" flexWrap="wrap">
                              {judge.assignedEvents.length ? (
                                judge.assignedEvents.map((event) => (
                                  <form
                                    key={`${judge.id}-${event.id}`}
                                    action={unassignJudgeFromEventAction}
                                  >
                                    <input
                                      type="hidden"
                                      name="judgeId"
                                      value={judge.id}
                                    />
                                    <input
                                      type="hidden"
                                      name="eventId"
                                      value={event.id}
                                    />
                                    <Button type="submit" size="xs" variant="outline">
                                      {event.name} x
                                    </Button>
                                  </form>
                                ))
                              ) : (
                                <Badge colorScheme="gray">No events assigned</Badge>
                              )}
                            </HStack>
                          </Stack>
                        </CardBody>
                      </Card>
                    ))}
                  </Stack>
                </Stack>
              </CardBody>
            </Card>
          </SimpleGrid>

          <SimpleGrid columns={{ base: 1, xl: 2 }} spacing="6">
            <Card borderRadius="2xl" boxShadow="lg" id="applications">
              <CardHeader>
                <Heading size="md">Teams and entries</Heading>
                <Text mt="2" color="gray.500">
                  Admin view of groups, individual entries, and request status.
                </Text>
              </CardHeader>
              <CardBody pt="0">
                <StructuredList>
                  {data.applications.map((application) => (
                    <StructuredListItem key={application.id}>
                      <StructuredListCell>
                        <Box>
                          <Text fontWeight="semibold">
                            {application.teamName ?? application.studentName}
                          </Text>
                          <Text color="gray.500" fontSize="sm">
                            {application.eventName} /{" "}
                            {application.eventType === "team" ? "Team" : "Individual"}
                          </Text>
                          {application.teamName ? (
                            <Text color="gray.600" fontSize="sm" mt="1">
                              Team: {application.teamName}
                            </Text>
                          ) : null}
                          {application.teamMembers.length ? (
                            <Text color="gray.500" fontSize="xs" mt="1">
                              Roster: {memberSummary(application.teamMembers)}
                            </Text>
                          ) : (
                            <Text color="gray.500" fontSize="xs" mt="1">
                              Registration: {application.registrationNumber}
                            </Text>
                          )}
                        </Box>
                      </StructuredListCell>
                      <StructuredListCell flex="0">
                        <Stack spacing="1" align="end">
                          <Badge colorScheme={statusColor(application.status)}>
                            {formatStatus(application.status)}
                          </Badge>
                          <Text fontSize="xs" color="gray.500">
                            {formatDate(application.appliedAt)}
                          </Text>
                        </Stack>
                      </StructuredListCell>
                    </StructuredListItem>
                  ))}
                </StructuredList>
              </CardBody>
            </Card>

            <Card borderRadius="2xl" boxShadow="lg" id="scoreboard">
              <CardHeader>
                <Heading size="md">Scoreboard</Heading>
                <Text mt="2" color="gray.500">
                  Live leaderboard from validated and locked judge scores.
                </Text>
              </CardHeader>
              <CardBody pt="0">
                <StructuredList>
                  {data.leaderboard.map((entry, index) => (
                    <StructuredListItem key={`${entry.eventName}-${entry.participantName}`}>
                      <StructuredListCell>
                        <Box>
                          <Text fontWeight="semibold">
                            #{index + 1} {entry.participantName}
                          </Text>
                          <Text color="gray.500" fontSize="sm">
                            {entry.eventName} /{" "}
                            {entry.eventType === "team" ? "Team" : "Individual"}
                          </Text>
                          {entry.teamMembers.length ? (
                            <Text color="gray.500" fontSize="xs" mt="1">
                              Roster: {memberSummary(entry.teamMembers)}
                            </Text>
                          ) : entry.registrationNumber ? (
                            <Text color="gray.500" fontSize="xs" mt="1">
                              Registration: {entry.registrationNumber}
                            </Text>
                          ) : null}
                        </Box>
                      </StructuredListCell>
                      <StructuredListCell flex="0">
                        <Stack spacing="1" align="end">
                          <Badge colorScheme="teal">{entry.score.toFixed(1)}</Badge>
                          <Text color="gray.500" fontSize="xs">
                            {entry.latestRound}
                          </Text>
                        </Stack>
                      </StructuredListCell>
                    </StructuredListItem>
                  ))}
                </StructuredList>
              </CardBody>
            </Card>

            <Card borderRadius="2xl" boxShadow="lg" id="score-queue">
              <CardHeader>
                <Heading size="md">Score review</Heading>
                <Text mt="2" color="gray.500">
                  Review submissions and update their status.
                </Text>
              </CardHeader>
              <CardBody pt="0">
                <Stack spacing="4">
                  {data.validationQueue.map((item) => (
                    <Card key={item.id} variant="outline" borderRadius="xl">
                      <CardBody>
                        <Stack spacing="4">
                          <Flex align="start" justify="space-between" gap="3">
                            <Box>
                              <Heading size="sm">{item.eventName}</Heading>
                              <Text mt="1" color="gray.500" fontSize="sm">
                                {item.roundName} / {item.participantName}
                              </Text>
                            </Box>
                            <Badge colorScheme={statusColor(item.status)}>
                              {formatStatus(item.status)}
                            </Badge>
                          </Flex>
                          <HStack justify="space-between" align="start">
                            <Text color="gray.600" fontSize="sm">
                              Reviewed by {item.judgeName}
                            </Text>
                            <Text fontWeight="semibold">
                              {item.weightedTotal.toFixed(1)}
                            </Text>
                          </HStack>
                          <HStack spacing="3" flexWrap="wrap">
                            {item.status === "draft" ? (
                              <form action={validateScoreDraft}>
                                <input type="hidden" name="draftId" value={item.id} />
                                <Button type="submit" size="sm" colorScheme="teal">
                                  Validate
                                </Button>
                              </form>
                            ) : null}
                            {item.status === "draft" || item.status === "validated" ? (
                              <form action={lockScoreDraft}>
                                <input type="hidden" name="draftId" value={item.id} />
                                <Button type="submit" size="sm" variant="outline">
                                  Lock
                                </Button>
                              </form>
                            ) : null}
                          </HStack>
                        </Stack>
                      </CardBody>
                    </Card>
                  ))}
                </Stack>
              </CardBody>
            </Card>
          </SimpleGrid>
        </Stack>
      </Container>
    </AppShell>
  );
}
